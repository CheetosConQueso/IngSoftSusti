/**
 * Contiene toda la lógica para el envío de notificaciones por correo
 * y la creación de notificaciones en la app.
 */
import * as admin from 'firebase-admin';
import { logger } from 'firebase-functions';
import { Resend } from 'resend';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { JobListing } from '../types';

const db = admin.firestore();

// Inicializa Resend. Deberías guardar tu API key en Firebase Secret Manager.
// Para configurar el secreto, ejecuta:
// firebase functions:secrets:set RESEND_API_KEY
// Luego, en la configuración de la función, asegúrate de que tenga acceso al secreto.
let resend: Resend | null = null;

/**
 * Obtiene una instancia del cliente de Resend, inicializándola solo si es necesario.
 * Esto evita inicializar el SDK en el scope global, lo que puede causar timeouts en el deploy.
 */
function getResendClient(): Resend | null {
  // Solo inicializa si no lo ha hecho antes Y si la API key existe y es válida.
  if (
    resend === null &&
    process.env.RESEND_API_KEY &&
    process.env.RESEND_API_KEY !== 're_dev_placeholder'
  ) {
    resend = new Resend(process.env.RESEND_API_KEY);
  }
  return resend;
}

/**
 * Envía correos electrónicos usando Resend.
 * NOTA: Para usarlo, necesitas instalar el SDK: `npm install resend`
 */
async function sendEmail(email: string, subject: string, htmlBody: string): Promise<void> {
  const resendClient = getResendClient();
  // Si el cliente no se pudo inicializar (falta API key), solo simula el envío.
  if (!resendClient) {
    logger.warn('Resend API key no configurada. Se simulará el envío de correo.');
    logger.info(`(Simulación) Correo para: ${email}`);
    logger.info(`(Simulación) Asunto: ${subject}`);
    logger.info(`(Simulación) Cuerpo: ${htmlBody.substring(0, 200)}...`);
    return Promise.resolve();
  }

  logger.info(`Enviando correo real vía Resend a: ${email}`);

  try {
    const { data, error } = await resendClient.emails.send({
      from: 'ChapaTuChamba <onboarding@resend.dev>', // IMPORTANTE: Reemplaza con tu dominio verificado en Resend
      to: [email],
      subject: subject,
      html: htmlBody,
    });

    if (error) {
      throw error;
    }

    logger.info(`Correo enviado exitosamente a ${email}. ID: ${data?.id}`);
  } catch (error) {
    logger.error(`Error al enviar correo a ${email} usando Resend:`, error);
    throw error; // Re-lanzamos el error para que la función que lo llamó sepa que falló.
  }
}

/**
 * Procesa y envía notificaciones de trabajos recomendados a los usuarios
 * según la frecuencia especificada ('daily' o 'weekly').
 */
export async function runProcessAndSendJobNotifications(frequency: 'daily' | 'weekly') {
  logger.info(`Iniciando envío de notificaciones para frecuencia: ${frequency}`);

  const usersSnapshot = await db
    .collection('users')
    .where('preferences.notificationFrequency', '==', frequency)
    .get();

  if (usersSnapshot.empty) {
    logger.info(`No hay usuarios suscritos a notificaciones ${frequency}.`);
    return;
  }

  for (const userDoc of usersSnapshot.docs) {
    const userId = userDoc.id;
    const userData = userDoc.data();
    const userEmail = userData.email; // Asumiendo que guardas el email en el doc del usuario

    if (!userEmail) {
      logger.warn(`Usuario ${userId} no tiene email, saltando notificación por correo.`);
      continue;
    }

    // 1. Obtener las últimas recomendaciones
    const today = new Date().toISOString().split('T')[0];
    const recommendationDoc = await db
      .collection(`users/${userId}/recommendations`)
      .doc(today)
      .get();

    if (!recommendationDoc.exists) {
      logger.info(`No hay recomendaciones generadas hoy para el usuario ${userId}.`);
      continue;
    }

    const recommendedJobs = recommendationDoc.data()?.jobs || [];
    if (recommendedJobs.length === 0) {
      logger.info(`La lista de recomendaciones para ${userId} está vacía.`);
      continue;
    }

    // 2. Obtener los detalles completos de los trabajos
    const jobIds = recommendedJobs.map((rec: any) => rec.jobId).slice(0, 5); // Limitar a 5 para el email
    const jobPromises = jobIds.map((id: string) => db.collection('jobs').doc(id).get());
    const jobDocs = await Promise.all(jobPromises);
    const jobs: JobListing[] = jobDocs
      .filter((doc) => doc.exists)
      .map((doc) => doc.data() as JobListing);

    if (jobs.length === 0) {
      logger.info(`No se encontraron detalles para los trabajos recomendados a ${userId}.`);
      continue;
    }

    // 3. Enviar notificación por correo
    const emailSubject = `Tus empleos recomendados de hoy en ChapaTuChamba`;
    const emailBody = `
      <h1>¡Hola ${userData.displayName || 'crack'}!</h1>
      <p>Aquí tienes los empleos que nuestro sistema ha encontrado para ti:</p>
      <ul>
        ${jobs
          .map(
            (job) =>
              `<li><a href="${job.jobUrl}"><strong>${job.title}</strong> en ${job.company}</a></li>`
          )
          .join('')}
      </ul>
      <p>¡Mucha suerte en tu búsqueda!</p>
    `;
    await sendEmail(userEmail, emailSubject, emailBody);

    // 4. Crear notificación en la app
    const notificationId = db
      .collection('users')
      .doc(userId)
      .collection('in_app_notifications')
      .doc().id;
    await db
      .collection('users')
      .doc(userId)
      .collection('in_app_notifications')
      .doc(notificationId)
      .set({
        id: notificationId,
        title: 'Nuevos empleos recomendados',
        body: `Hemos encontrado ${jobs.length} nuevas oportunidades para ti. ¡Revísalas ahora!`,
        createdAt: admin.firestore.Timestamp.now(),
        isRead: false,
        jobIds: jobs.map((j) => j.id), // Guardar los IDs para enlazar en la app
      });
  }

  logger.info(`Proceso de notificaciones (${frequency}) completado.`);
}

/**
 * Limpia notificaciones antiguas (ej. más de 30 días) para mantener la base de datos limpia.
 */
export async function runCleanExpiredJobs() {
  logger.info('Iniciando runCleanExpiredJobs para limpiar notificaciones antiguas...');

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const timestampThirtyDaysAgo = admin.firestore.Timestamp.fromDate(thirtyDaysAgo);

  const query = db
    .collectionGroup('in_app_notifications')
    .where('createdAt', '<', timestampThirtyDaysAgo);

  const snapshot = await query.get();

  if (snapshot.empty) {
    logger.info('No hay notificaciones antiguas para eliminar.');
    return;
  }

  // Firestore batch writes are limited to 500 operations.
  const batchArray: admin.firestore.WriteBatch[] = [];
  batchArray.push(db.batch());
  let operationCounter = 0;
  let batchIndex = 0;

  snapshot.docs.forEach((doc) => {
    batchArray[batchIndex].delete(doc.ref);
    operationCounter++;

    if (operationCounter === 500) {
      batchArray.push(db.batch());
      batchIndex++;
      operationCounter = 0;
    }
  });

  await Promise.all(batchArray.map((batch) => batch.commit()));

  logger.info(`Limpieza completada. Se eliminaron ${snapshot.size} notificaciones antiguas.`);
}

/**
 * Se ejecuta todos los días para enviar resúmenes de empleos.
 */
export const dailyJobNotifications = onSchedule(
  {
    schedule: 'every day 09:00',
    timeZone: 'America/Lima',
  },
  () => runProcessAndSendJobNotifications('daily')
);

/**
 * Se ejecuta una vez a la semana para enviar resúmenes de empleos.
 */
export const weeklyJobNotifications = onSchedule(
  {
    schedule: 'every monday 09:00',
    timeZone: 'America/Lima',
  },
  () => runProcessAndSendJobNotifications('weekly')
);

/**
 * Se ejecuta una vez a la semana para limpiar notificaciones antiguas.
 */
export const weeklyCleanup = onSchedule(
  {
    schedule: 'every monday 03:00',
    timeZone: 'America/Lima',
  },
  runCleanExpiredJobs
);
