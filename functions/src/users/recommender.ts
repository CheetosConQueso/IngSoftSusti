import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';
import { UserProfile, JobListing, JobRecommendation } from '../types';
import { sendJobAlertEmail } from '../services/emailService';

if (admin.apps.length === 0) {
  admin.initializeApp();
}
const db = admin.firestore();

/**
 * Divide un array en trozos de un tamaño específico.
 * @param array El array a dividir.
 * @param size El tamaño de cada trozo.
 * @returns Un array de arrays (trozos).
 */
function chunkArray<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

// =================================================================================
// 1. GENERATION: Create recommendations when a new job is added.
// =================================================================================

/**
 * Se activa cuando se crea un nuevo trabajo.
 * Busca usuarios cuyas preferencias coincidan y crea un documento de recomendación para cada uno.
 * Este enfoque es más eficiente que iterar sobre todos los usuarios diariamente.
 */
export const generateJobRecommendations = onDocumentCreated('jobs/{jobId}', async (event) => {
  const snap = event.data;
  if (!snap) {
    console.log('No data associated with the event.');
    return;
  }
  const newJob = { id: snap.id, ...snap.data() } as JobListing;
  console.log(`Nuevo trabajo detectado: ${newJob.title} (${newJob.id})`);

  // Para encontrar usuarios interesados, consultamos aquellos que tengan palabras clave superpuestas.
  // Nota: Esta consulta puede ser amplia. Firestore no es ideal para coincidencias complejas.
  // Para un sistema más avanzado, podrías usar un servicio de búsqueda dedicado como Algolia.
  const jobKeywords = (newJob._searchKeywords || []).slice(0, 10);
  if (jobKeywords.length === 0) {
    console.log(`El trabajo ${newJob.id} no tiene palabras clave para buscar usuarios.`);
    return;
  }

  // Esta consulta requiere un índice de Firestore. Si no existe, la función fallará.
  // El índice necesario es: `users` -> `jobPreferences.keywords` (array)
  const usersQuery = db.collection('users').where('jobPreferences.keywords', 'array-contains-any', jobKeywords);
  const usersSnapshot = await usersQuery.get();

  if (usersSnapshot.empty) {
    console.log(`No se encontraron usuarios con palabras clave coincidentes para el trabajo ${newJob.id}.`);
    return;
  }

  const batch = db.batch();
  let recommendationsCount = 0;

  usersSnapshot.forEach((userDoc) => {
    const user = userDoc.data() as UserProfile;
    const prefs = user.jobPreferences;
    if (!prefs || (!user.notificationPreferences?.email && !user.notificationPreferences?.inApp)) {
      return; // Saltar si el usuario no tiene preferencias o ninguna notificación activada.
    }

    // Filtrado adicional en memoria (más escalable que consultas complejas)
    const locationMatch = !prefs.locations || prefs.locations.length === 0 || prefs.locations.map((l) => l.toLowerCase()).includes(newJob.location.toLowerCase());
    const salaryMatch = !prefs.minSalary || !newJob.salary?.min || newJob.salary.min >= prefs.minSalary;

    if (locationMatch && salaryMatch) {
      const recommendationRef = db.collection('jobRecommendations').doc(); // Auto-generar ID
      batch.set(recommendationRef, {
        userId: user.uid,
        jobId: newJob.id,
        jobTitle: newJob.title,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        status: {
          inAppNotified: false,
          emailNotified: false,
        },
      });
      recommendationsCount++;
    }
  });

  if (recommendationsCount > 0) {
    console.log(`Creando ${recommendationsCount} recomendaciones para el trabajo ${newJob.id}.`);
    await batch.commit();
  } else {
    console.log(`No se generaron recomendaciones tras el filtrado para el trabajo ${newJob.id}.`);
  }
});

/**
 * Se activa cuando se crea una nueva recomendación.
 * Crea una notificación visible en la subcolección del usuario.
 */
export const inAppNotificationTrigger = onDocumentCreated('jobRecommendations/{recommendationId}', async (event) => {
  const snap = event.data;
  if (!snap) return;

  const recommendation = snap.data() as JobRecommendation;
  const userDoc = await db.collection('users').doc(recommendation.userId).get();
  if (!userDoc.exists) return;

  const user = userDoc.data() as UserProfile;

  // Solo crear notificación si el usuario las tiene activadas
  if (user.notificationPreferences?.inApp) {
    const jobDoc = await db.collection('jobs').doc(recommendation.jobId).get();
    if (!jobDoc.exists) return;
    const job = jobDoc.data() as JobListing;

    const notificationRef = db.collection('users').doc(recommendation.userId).collection('notifications').doc(recommendation.jobId);
    await notificationRef.set({
      jobId: recommendation.jobId,
      title: job.title,
      company: job.company,
      read: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Marcar como notificado para prevenir re-procesamiento
    await snap.ref.update({ 'status.inAppNotified': true });
    console.log(`Notificación en la app creada para el usuario ${recommendation.userId} para el trabajo ${recommendation.jobId}.`);
  } else {
    // Marcar como 'notificado' de todas formas para no volver a comprobar esta recomendación.
    await snap.ref.update({ 'status.inAppNotified': true });
  }
});

/**
 * Función programada que se ejecuta diariamente para enviar informes por correo.
 * Maneja tanto las frecuencias diarias como las semanales.
 */
export const emailReportScheduler = onSchedule('every day 09:00', async () => {
  console.log('Iniciando el planificador de informes por correo...');

  const today = new Date().getDay(); // 0 = Domingo, 1 = Lunes, etc.
  const isSunday = today === 0; // Elegimos el domingo para los informes semanales

  // Obtener todas las recomendaciones que aún no se han enviado por correo.
  const recommendationsSnapshot = await db.collection('jobRecommendations')
    .where('status.emailNotified', '==', false)
    .get();

  if (recommendationsSnapshot.empty) {
    console.log('No hay nuevas recomendaciones para enviar por correo.');
    return;
  }

  // Agrupar recomendaciones por usuario
  const reportsByUser = new Map<string, { id: string; data: JobRecommendation }[]>();
  recommendationsSnapshot.forEach((doc) => {
    const rec = { id: doc.id, data: doc.data() as JobRecommendation };
    if (!reportsByUser.has(rec.data.userId)) {
      reportsByUser.set(rec.data.userId, []);
    }
    reportsByUser.get(rec.data.userId)!.push(rec);
  });

  // Procesar el informe de cada usuario
  for (const [userId, recommendations] of reportsByUser.entries()) {
    const userDoc = await db.collection('users').doc(userId).get();
    if (!userDoc.exists) continue;

    const user = userDoc.data() as UserProfile;
    const frequency = user.notificationPreferences?.frequency;

    const shouldSendDaily = frequency === 'daily';
    const shouldSendWeekly = frequency === 'weekly' && isSunday;

    if (user.notificationPreferences?.email && (shouldSendDaily || shouldSendWeekly)) {
      const jobIds = recommendations.map((r) => r.data.jobId);

      // Obtener detalles completos de los trabajos
      // Se divide en trozos para evitar el límite de 30 items en consultas 'in' de Firestore.
      const jobIdsChunks = chunkArray(jobIds, 30);
      const jobsToSend: JobListing[] = [];

      for (const chunk of jobIdsChunks) {
        const jobsSnapshot = await db.collection('jobs').where(admin.firestore.FieldPath.documentId(), 'in', chunk).get();
        jobsSnapshot.forEach((doc) => {
          jobsToSend.push({ id: doc.id, ...doc.data() } as JobListing);
        });
      }

      if (jobsToSend.length > 0) {
        console.log(`Enviando informe ${frequency} a ${user.email} con ${jobsToSend.length} trabajos.`);
        await sendJobAlertEmail(user, jobsToSend);

        // Marcar estas recomendaciones como enviadas en un batch
        const batch = db.batch();
        recommendations.forEach((rec) => {
          const recRef = db.collection('jobRecommendations').doc(rec.id);
          batch.update(recRef, { 'status.emailNotified': true });
        });
        await batch.commit();
      }
    }
  }

  console.log('Planificador de informes por correo finalizado.');
});

/**
 * Función invocable para forzar el procesamiento de recomendaciones para un usuario (para pruebas).
 * Esto no genera nuevas recomendaciones, solo procesa las que ya existen y están pendientes de envío por email.
 */
export const forceRecommendationProcessingForUser = onCall(async (request) => {
  const userId = request.data.userId;
  if (!request.auth || !userId) {
    throw new HttpsError('unauthenticated', 'La función debe ser llamada por un usuario autenticado.');
  }

  console.log(`Forzando procesamiento de recomendaciones para el usuario: ${userId}`);
  const userDoc = await db.collection('users').doc(userId).get();

  if (!userDoc.exists) {
    throw new HttpsError('not-found', 'Usuario no encontrado.');
  }
  const user = userDoc.data() as UserProfile;

  // Encontrar recomendaciones pendientes para este usuario
  const recommendationsSnapshot = await db.collection('jobRecommendations').where('userId', '==', userId).where('status.emailNotified', '==', false).get();

  if (recommendationsSnapshot.empty) {
    return { success: true, message: `No hay recomendaciones pendientes para el usuario ${userId}` };
  }

  const recommendations = recommendationsSnapshot.docs.map((doc) => ({ id: doc.id, data: doc.data() as JobRecommendation }));
  const jobIds = recommendations.map((r) => r.data.jobId);
  // Se divide en trozos para evitar el límite de 30 items en consultas 'in' de Firestore.
  const jobIdsChunks = chunkArray(jobIds, 30);
  const jobsToSend: JobListing[] = [];

  for (const chunk of jobIdsChunks) {
    const jobsSnapshot = await db.collection('jobs').where(admin.firestore.FieldPath.documentId(), 'in', chunk).get();
    jobsSnapshot.forEach((doc) => {
      jobsToSend.push({ id: doc.id, ...doc.data() } as JobListing);
    });
  }

  if (jobsToSend.length > 0) {
    await sendJobAlertEmail(user, jobsToSend);

    const batch = db.batch();
    recommendations.forEach((rec) => {
      const recRef = db.collection('jobRecommendations').doc(rec.id);
      batch.update(recRef, { 'status.emailNotified': true });
    });
    await batch.commit();
    return { success: true, message: `Informe de ${jobsToSend.length} trabajos enviado a ${user.email}` };
  }

  return { success: true, message: 'No se encontraron trabajos válidos para las recomendaciones pendientes.' };
});