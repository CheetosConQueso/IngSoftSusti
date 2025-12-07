/**
 * Funciones para el envío de notificaciones por email
 * Se ejecutan de forma programada o triggered
 */

import { logger } from 'firebase-functions';
import { onSchedule } from 'firebase-functions/v2/scheduler';

import { ResendService } from '../services/resendService';
import {
  getValidCleanJobs,
  saveEmailNotificationLog,
} from '../services/firestoreService';
import { JobMatchingService } from '../services/jobMatchingService';
import { JobCleanupService } from '../services/jobCleanupService';
import * as admin from 'firebase-admin';
import { UserPreferencesDoc } from '../utils/types';

/**
 * Procesa y envía notificaciones de empleo para una frecuencia de email dada.
 * @param {('daily' | 'weekly' | 'monthly')} frequency - La frecuencia de los correos.
 */
export async function runProcessAndSendJobNotifications(frequency: 'daily' | 'weekly' | 'monthly') {
  const db = admin.firestore();
  const functionName = `[EMAIL] [${frequency.toUpperCase()}]`;

  logger.info(`${functionName} Starting job notification send.`);

  // 1. Obtener todos los usuarios para la frecuencia dada.
  const usersSnapshot = await db.collection('users').where('preferences.emailFrequency', '==', frequency).get();

  if (usersSnapshot.empty) {
    logger.info(`${functionName} No users for this frequency.`);
    return;
  }

  // 2. Obtener empleos válidos UNA SOLA VEZ.
  const validJobs = await getValidCleanJobs(500);
  if (validJobs.length === 0) {
    logger.info(`${functionName} No valid jobs found to process.`);
    return;
  }

  const processUser = async (userDoc: admin.firestore.QueryDocumentSnapshot) => {
    const userId = userDoc.id;
    const userData = userDoc.data();

    if (!userData.preferences) {
      logger.warn(`[EMAIL] User ${userId} has no preferences set, skipping.`);
      return { status: 'skipped', reason: 'no_preferences' };
    }

    const preferences: UserPreferencesDoc = {
      ...userData.preferences,
      userId,
    };

    try {
      // 4. Realizar el matching de empleos.
      const matchedJobs = validJobs
        .map((job) => {
          const { score, reasons } = JobMatchingService.calculateMatchScore(job, preferences);
          return JobMatchingService.createMatchedJob(job, userId, score, reasons);
        })
        .filter((job) => job.matchScore >= 30); // Filtro mínimo de relevancia.

      if (matchedJobs.length === 0) {
        return { status: 'skipped', reason: 'no_matched_jobs' };
      }

      // 5. Ordenar y seleccionar los mejores empleos.
      const topJobs = JobMatchingService.sortByScore(matchedJobs).slice(0, preferences.maxNotifications || 10);

      // 6. Enviar el email.
      const result = await ResendService.sendJobNotification(
        preferences.notificationEmail,
        topJobs,
        userData.displayName || userData.email,
        preferences.notificationFormat
      );

      if (result.success) {
        // 7. Guardar el registro de la notificación.
        await saveEmailNotificationLog({
          userId,
          userEmail: preferences.notificationEmail,
          jobIds: topJobs.map((job) => job.id || ''),
          jobCount: topJobs.length,
          subject: `${topJobs.length} nuevas ofertas de trabajo para ti`,
          sentAt: new Date(),
          status: 'sent',
          resendMessageId: result.messageId,
        });
        logger.info(`${functionName} Sent notification to user ${userId} with ${topJobs.length} jobs.`);
        return { status: 'success', userId, jobsSent: topJobs.length };
      } else {
        logger.error(`${functionName} Failed to send notification to user ${userId}:`, result.error);
        return { status: 'error', userId, error: result.error };
      }
    } catch (error) {
      logger.error(`${functionName} Error processing user ${userId}:`, error);
      return { status: 'error', userId, error };
    }
  };

  // 3. Procesar todos los usuarios en paralelo.
  const results = await Promise.allSettled(usersSnapshot.docs.map(processUser));

  const sentCount = results.filter(r => r.status === 'fulfilled' && r.value?.status === 'success').length;
  const errorCount = results.filter(r => r.status === 'rejected' || (r.status === 'fulfilled' && r.value?.status === 'error')).length;

  logger.info(`${functionName} Job notification send completed.`, {
    processedUsers: usersSnapshot.docs.length,
    sent: sentCount,
    errors: errorCount,
  });
}

/**
 * Envía notificaciones de empleos a los usuarios según sus preferencias
 * Se ejecuta cada 6 horas y procesa únicamente a los usuarios con frecuencia 'daily'.
 */
export const sendJobNotifications = onSchedule(
  {
    schedule: 'every 6 hours',
    memory: '512MiB',
  },
  async () => {
    await runProcessAndSendJobNotifications('daily').catch((error) => {
      logger.error('[EMAIL] [DAILY] Unhandled error in sendJobNotifications:', error);
    });
  }
);

/**
 * Envía notificaciones de empleos a usuarios con preferencia 'weekly'.
 * Se ejecuta cada lunes a las 9 AM (hora de Nueva York).
 */
export const sendWeeklyJobReport = onSchedule(
  {
    schedule: '0 9 * * MON', // Correct cron syntax for every Monday
    timeZone: 'America/New_York', // Specify timezone
    memory: '512MiB',
  },
  async () => {
    await runProcessAndSendJobNotifications('weekly').catch((error) => {
      logger.error('[EMAIL] [WEEKLY] Unhandled error in sendWeeklyJobReport:', error);
    });
  }
);

/**
 * Envía notificaciones de empleos a usuarios con preferencia 'monthly'.
 * Se ejecuta el primer día de cada mes a las 9 AM (hora de Nueva York).
 */
export const sendMonthlyJobReport = onSchedule(
  {
    schedule: '0 9 1 * *',
    timeZone: 'America/New_York',
    memory: '512MiB',
  },
  async () => {
    await runProcessAndSendJobNotifications('monthly').catch((error) => {
      logger.error('[EMAIL] [MONTHLY] Unhandled error in sendMonthlyJobReport:', error);
    });
  }
);

/**
 * Lógica principal para limpiar trabajos expirados.
 */
export async function runCleanExpiredJobs() {
  try {
    logger.info('[CLEANUP] Starting expired jobs cleanup task.');

    const result = await JobCleanupService.deleteExpiredJobs();

    logger.info('[CLEANUP] Expired jobs cleanup task finished.', result);
  } catch (error) {
    logger.error('[CLEANUP] Error during expired jobs cleanup:', error);
  }
}

/**
 * Limpia periódicamente los trabajos expirados de la base de datos.
 * Se ejecuta una vez al día a las 3 AM.
 */
export const cleanExpiredJobs = onSchedule(
  {
    schedule: process.env.EMAIL_CLEANUP_SCHEDULE || '0 3 * * *',
    timeZone: 'America/New_York',
  },
  runCleanExpiredJobs
);
