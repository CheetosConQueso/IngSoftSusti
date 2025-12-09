import * as admin from 'firebase-admin';
import { logger } from 'firebase-functions';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onMessagePublished } from 'firebase-functions/v2/pubsub';
import { getResendClient } from '../core/clients';
import { JobListing } from '../types';

const db = admin.firestore();

async function sendEmail(email: string, subject: string, htmlBody: string): Promise<void> {
  const resendClient = getResendClient();
  if (!resendClient) {
    logger.warn('Resend API key no configurada. Se simulará el envío de correo.');
    logger.info(`(Simulación) Correo para: ${email}`);
    logger.info(`(Simulación) Asunto: ${subject}`);
    logger.info(`(Simulación) Cuerpo: ${htmlBody.substring(0, 200)}...`);
    return Promise.resolve();
  }

  const fromEmail = process.env.RESEND_FROM_EMAIL;
  if (!fromEmail || fromEmail.includes('onboarding@resend.dev')) {
    const errorMessage =
      'La variable de entorno RESEND_FROM_EMAIL no está configurada correctamente. Debe ser un dominio verificado.';
    logger.error(errorMessage);
    throw new Error(errorMessage);
  }

  logger.info(`Enviando correo real vía Resend a: ${email}`);

  try {
    const { data, error } = await resendClient.emails.send({
      from: fromEmail,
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
    throw error;
  }
}

interface RecommendedJob {
  jobId: string;
  score: number;
}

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
    const userEmail = userData.email;

    if (!userEmail) {
      logger.warn(`Usuario ${userId} no tiene email, saltando notificación por correo.`);
      continue;
    }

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

    const jobIds = recommendedJobs.map((rec: RecommendedJob) => rec.jobId).slice(0, 5);
    const jobPromises = jobIds.map((id: string) => db.collection('jobs').doc(id).get());
    const jobDocs = await Promise.all(jobPromises);
    const jobs: JobListing[] = jobDocs
      .filter((doc) => doc.exists)
      .map((doc) => doc.data() as JobListing);

    if (jobs.length === 0) {
      logger.info(`No se encontraron detalles para los trabajos recomendados a ${userId}.`);
      continue;
    }

    try {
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
    } catch (emailError) {
      logger.error(
        `No se pudo enviar el correo de notificación al usuario ${userId} (${userEmail}).`,
        emailError
      );
    }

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
        jobIds: jobs.map((j) => j.id),
      });
  }

  logger.info(`Proceso de notificaciones (${frequency}) completado.`);
}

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

export const dailyJobNotifications = onSchedule(
  {
    schedule: 'every day 09:00',
    timeZone: 'America/Lima',
  },
  () => runProcessAndSendJobNotifications('daily')
);

export const weeklyJobNotifications = onSchedule(
  {
    schedule: 'every monday 09:00',
    timeZone: 'America/Lima',
  },
  () => runProcessAndSendJobNotifications('weekly')
);

export const weeklyCleanup = onSchedule(
  {
    schedule: 'every monday 03:00',
    timeZone: 'America/Lima',
  },
  runCleanExpiredJobs
);

export const handleJobNotificationRequest = onMessagePublished(
  'trigger-job-notifications',
  async (event) => {
    const { frequency = 'daily', triggeredBy = 'unknown' } = event.data.message.json;
    logger.info(`Envío de notificaciones (${frequency}) activado manualmente por: ${triggeredBy}`);
    await runProcessAndSendJobNotifications(frequency);
  }
);
