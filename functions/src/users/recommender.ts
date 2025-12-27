import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';
import { UserProfile, JobListing, JobRecommendation } from '../types';
import { sendJobAlertEmail } from '../services/emailService';

/**
 * Define los tipos de datos para las funciones invocables (onCall) de este módulo.
 */
interface OnCallRequestData {
  userId: string;
}

interface OnCallResultData {
  success: boolean;
  message: string;
}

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
  const db = admin.firestore();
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
    // Añadimos una guarda para asegurarnos de que el documento de usuario no esté vacío
    // y que tenga las preferencias necesarias.
    const prefs = user.jobPreferences;
    if (!user || !prefs || (!user.notificationPreferences?.email && !user.notificationPreferences?.inApp)) {
      return; // Saltar si el usuario no tiene preferencias o ninguna notificación activada.
    }

    // Filtrado adicional en memoria (más escalable que consultas complejas)
    const locationMatch = !prefs.locations || prefs.locations.length === 0 || prefs.locations.map((l) => l.toLowerCase()).includes(newJob.location.toLowerCase());
    const salaryMatch = !prefs.minSalary || !newJob.salary?.min || newJob.salary.min >= prefs.minSalary;
    // El ID del usuario es el ID del documento, no un campo dentro de él.
    const userId = userDoc.id;

    if (locationMatch && salaryMatch) {
      const recommendationRef = db.collection('jobRecommendations').doc(); // Auto-generar ID
      batch.set(recommendationRef, {
        userId: userId,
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
  const db = admin.firestore();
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
export const emailReportScheduler = onSchedule({
  schedule: 'every day 09:00',
  timeZone: 'America/Lima',
  secrets: ['RESEND_API_KEY'], // Declara que esta función necesita acceso al secreto.
  memory: '512MiB',
},
async () => {
  const db = admin.firestore();
  console.log('Iniciando el planificador de informes por correo...');

  const today = new Date().getUTCDay(); // 0 = Domingo, 1 = Lunes, etc. Usar UTC para consistencia.
  const isMonday = today === 1; // Lunes es el día para los informes semanales

  // Obtener todas las recomendaciones que aún no se han enviado por correo.
  const recommendationsSnapshot = await db.collection('jobRecommendations')
    .where('status.emailNotified', '==', false)
    .get();

  if (recommendationsSnapshot.empty) {
    console.log('No hay nuevas recomendaciones para enviar por correo.');
    return;
  }
  console.log(`Se encontraron ${recommendationsSnapshot.size} recomendaciones pendientes de envío por correo.`);

  // Agrupar recomendaciones por usuario
  const reportsByUser = new Map<string, { id: string; data: JobRecommendation }[]>();
  recommendationsSnapshot.forEach((doc) => {
    const rec = { id: doc.id, data: doc.data() as JobRecommendation };
    if (!reportsByUser.has(rec.data.userId)) {
      reportsByUser.set(rec.data.userId, []);
    }
    reportsByUser.get(rec.data.userId)!.push(rec);
  });

  console.log(`Se agruparon recomendaciones para ${reportsByUser.size} usuarios únicos.`);

  // Procesar el informe de cada usuario
  for (const [userId, recommendations] of reportsByUser.entries()) {
    const userDoc = await db.collection('users').doc(userId).get();
    if (!userDoc.exists) {
      console.log(`Usuario ${userId} no encontrado, saltando sus ${recommendations.length} recomendaciones.`);
      continue;
    }

    const user = userDoc.data() as UserProfile;
    const frequency = user.notificationPreferences?.frequency;

    const shouldSendDaily = frequency === 'daily';
    const shouldSendWeekly = frequency === 'weekly' && isMonday;

    console.log(`Procesando usuario ${user.email} (ID: ${userId}) con frecuencia '${frequency}'. Hoy es Lunes: ${isMonday}.`);

    if (user.notificationPreferences?.email && (shouldSendDaily || shouldSendWeekly)) { // prettier-ignore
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
        console.log(`[TRY-BLOCK] Intentando enviar correo para ${user.email}.`);
        try {
          console.log(`Enviando informe ${frequency} a ${user.email} con ${jobsToSend.length} trabajos.`);
          await sendJobAlertEmail(user, jobsToSend);

          // Marcar estas recomendaciones como enviadas solo si el correo se envió con éxito.
          const batch = db.batch();
          recommendations.forEach((rec) => {
            const recRef = db.collection('jobRecommendations').doc(rec.id);
            batch.update(recRef, { 'status.emailNotified': true });
          });
          await batch.commit();
        } catch (error) {
          // Si el envío de correo falla (ej. por dominio no verificado), registramos el error
          // pero no detenemos el bucle, permitiendo que se procesen los demás usuarios.
          console.error({
            message: `[CATCH-BLOCK] Falló el envío de correo para ${user.email} (ID: ${userId}). El proceso continuará.`,
            user: user.email,
            error: error,
          });
        }
      }
    } else {
      console.log(`Saltando envío para ${user.email} porque sus preferencias no coinciden (email: ${user.notificationPreferences?.email}, freq: ${frequency}) o no es el día correcto.`);
    }
  }

  console.log('Planificador de informes por correo finalizado.');
});

/**
 * Función invocable para forzar el procesamiento de recomendaciones para un usuario (para pruebas).
 * Esto no genera nuevas recomendaciones, solo procesa las que ya existen y están pendientes de envío por email.
 */
export const forceRecommendationProcessingForUser = onCall<OnCallRequestData>(
  async (request): Promise<OnCallResultData> => {
  const db = admin.firestore();
  const userId = request.data.userId;
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'La función debe ser llamada por un usuario autenticado.');
  }
  if (!userId || typeof userId !== 'string') {
    // Error más específico si el userId no se proporciona en el payload.
    throw new HttpsError('invalid-argument', 'La función debe ser llamada con un "userId" en el payload de datos.');
  }

  console.log(`Forzando procesamiento de recomendaciones para el usuario: ${userId}`);
  const userDoc = await db.collection('users').doc(userId).get();

  if (!userDoc.exists) {
    throw new HttpsError('not-found', 'Usuario no encontrado.');
  }
  const user = userDoc.data() as UserProfile;
  console.log(`Usuario encontrado: ${user.email}. Buscando recomendaciones pendientes...`);

  // Encontrar recomendaciones pendientes para este usuario
  const recommendationsSnapshot = await db.collection('jobRecommendations').where('userId', '==', userId).where('status.emailNotified', '==', false).get();

  if (recommendationsSnapshot.empty) {
    const message = `No se encontraron recomendaciones pendientes de envío por correo para el usuario ${user.email} (ID: ${userId}).`;
    console.log(message);
    return { success: true, message: message };
  }

  const recommendations = recommendationsSnapshot.docs.map((doc) => ({ id: doc.id, data: doc.data() as JobRecommendation }));
  const jobIds = recommendations.map((r) => r.data.jobId);
  // Se divide en trozos para evitar el límite de 30 items en consultas 'in' de Firestore.
  const jobIdsChunks = chunkArray(jobIds, 30);
  const jobsToSend: JobListing[] = [];

  console.log(`Se encontraron ${recommendations.length} recomendaciones. Obteniendo detalles de ${jobIds.length} trabajos...`);
  for (const chunk of jobIdsChunks) {
    const jobsSnapshot = await db.collection('jobs').where(admin.firestore.FieldPath.documentId(), 'in', chunk).get();
    jobsSnapshot.forEach((doc) => {
      jobsToSend.push({ id: doc.id, ...doc.data() } as JobListing);
    });
  }

  if (jobsToSend.length > 0) {
    console.log(`Enviando correo a ${user.email} con ${jobsToSend.length} trabajos.`);
    await sendJobAlertEmail(user, jobsToSend);

    const batch = db.batch();
    recommendations.forEach((rec) => {
      const recRef = db.collection('jobRecommendations').doc(rec.id);
      batch.update(recRef, { 'status.emailNotified': true });
    });
    await batch.commit();
    const message = `Informe de ${jobsToSend.length} trabajos enviado a ${user.email}.`;
    console.log(message);
    return { success: true, message: message };
  }

  const message = `Se encontraron ${recommendations.length} recomendaciones, pero no se pudieron obtener los detalles de los trabajos correspondientes (quizás fueron eliminados). No se envió ningún correo.`;
  console.log(message);
  return { success: true, message: message };
});

/**
 * Regenera las recomendaciones para un usuario basándose en sus preferencias actuales
 * contra todos los trabajos activos existentes. Ideal para ser llamada cuando un
 * usuario actualiza su perfil.
 */
export const regenerateRecommendationsForUser = onCall<OnCallRequestData>(
  async (request): Promise<OnCallResultData> => {
  const db = admin.firestore();
  const userId = request.data.userId;

  // Autenticación y validación
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'La función debe ser llamada por un usuario autenticado.');
  }
  if (!userId || typeof userId !== 'string') {
    throw new HttpsError('invalid-argument', 'La función debe ser llamada con un "userId".');
  }

  // 1. Obtener las preferencias actualizadas del usuario
  const userDoc = await db.collection('users').doc(userId).get();
  if (!userDoc.exists) {
    throw new HttpsError('not-found', 'Usuario no encontrado.');
  }
  const user = userDoc.data() as UserProfile;
  const prefs = user.jobPreferences;

  if (!prefs || !prefs.keywords || prefs.keywords.length === 0) {
    return { success: true, message: 'El usuario no tiene palabras clave en sus preferencias para generar recomendaciones.' };
  }

  console.log(`Regenerando recomendaciones para ${user.email} con palabras clave: ${prefs.keywords.join(', ')}`);

  // 2. Buscar trabajos que coincidan con las palabras clave del usuario
  const keywordsToQuery = prefs.keywords.slice(0, 10); // Firestore limita 'array-contains-any' a 10 elementos
  const jobsQuery = db.collection('jobs').where('status', '==', 'active').where('_searchKeywords', 'array-contains-any', keywordsToQuery);
  const jobsSnapshot = await jobsQuery.get();

  if (jobsSnapshot.empty) {
    console.log(`No se encontraron trabajos activos que coincidan con las preferencias del usuario ${user.email}.`);
    return { success: true, message: 'No se encontraron trabajos que coincidan con las nuevas preferencias.' };
  }
  console.log(`Se encontraron ${jobsSnapshot.size} trabajos potenciales que coinciden con las palabras clave.`);

  // 3. Filtrar trabajos para los que ya existe una recomendación
  const existingRecsSnapshot = await db.collection('jobRecommendations').where('userId', '==', userId).get();
  const existingJobIds = new Set(existingRecsSnapshot.docs.map((doc) => doc.data().jobId));
  console.log(`El usuario ya tiene ${existingJobIds.size} recomendaciones existentes.`);

  const newJobsToRecommend = jobsSnapshot.docs.filter((doc) => !existingJobIds.has(doc.id));
  console.log(`Después de filtrar, quedan ${newJobsToRecommend.length} trabajos nuevos para recomendar.`);

  if (newJobsToRecommend.length === 0) {
    return { success: true, message: 'Las recomendaciones ya están al día con los trabajos existentes.' };
  }

  // 4. Crear nuevas recomendaciones en un lote
  const batch = db.batch();
  let recommendationsCount = 0;

  console.log('Iniciando bucle para crear lote de recomendaciones...');
  newJobsToRecommend.forEach((jobDoc) => {
    const job = { id: jobDoc.id, ...jobDoc.data() } as JobListing;

    try {
      // Se pueden volver a aplicar filtros más finos en memoria si es necesario
      // Añadimos una guarda para job.location para evitar errores si el campo no existe.
      const userLocations = (prefs.locations || []).map((l) => l.toLowerCase()).filter(l => l); // Filtra strings vacíos
      const jobLocation = job.location?.toLowerCase();
      // La coincidencia de ubicación es más flexible: es verdadera si el usuario no tiene preferencias,
      // o si alguna de sus ubicaciones preferidas es una subcadena de la ubicación del trabajo.
      const locationMatch = userLocations.length === 0 || (jobLocation && userLocations.some(userLoc => jobLocation.includes(userLoc)));

      const userMinSalary = prefs.minSalary || 0;
      const jobMinSalary = job.salary?.min;
      const salaryMatch = userMinSalary === 0 || !jobMinSalary || jobMinSalary >= userMinSalary;

      if (locationMatch && salaryMatch) {
        const recommendationRef = db.collection('jobRecommendations').doc();
        batch.set(recommendationRef, {
          userId: userId,
          jobId: job.id,
          jobTitle: job.title,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          status: { inAppNotified: false, emailNotified: false },
        });
        recommendationsCount++;
      }
      // Log de depuración para los primeros 5 trabajos para no inundar los logs.
      if (newJobsToRecommend.indexOf(jobDoc) < 5) {
        console.log({
          jobId: job.id,
          jobLocation: job.location,
          userLocations: prefs.locations,
          locationMatch,
          salaryMatch,
          passes: locationMatch && salaryMatch,
        });
      }
    } catch (loopError) {
      // Este log es crucial. Si hay un error con un trabajo específico, lo veremos aquí.
      console.error(`Error procesando el trabajo ${job.id} en el bucle de regeneración:`, loopError);
    }
  });
  console.log(`Bucle finalizado. Se añadirán ${recommendationsCount} recomendaciones al lote.`);

  if (recommendationsCount > 0) {
    console.log('Intentando confirmar el lote (batch.commit)...');
    await batch.commit();
    const message = `Se generaron ${recommendationsCount} nuevas recomendaciones para ${user.email}.`;
    console.log(message);
    return { success: true, message };
  }

  return { success: true, message: `No se generaron nuevas recomendaciones tras el filtrado para ${user.email}.` };
});