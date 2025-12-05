/**
 * Funciones para envío de notificaciones por email
 * Se ejecutan de forma programada o triggered
 */

import * as functions from 'firebase-functions';
import { ResendService } from '../services/resendService';
import { getValidCleanJobs, getMatchedJobsForUser, getUserPreferences, saveEmailNotificationLog } from '../services/firestoreService';
import { JobMatchingService } from '../services/jobMatchingService';
import * as admin from 'firebase-admin';

/**
 * Envía notificaciones de empleos a los usuarios según sus preferencias
 * Se ejecuta cada 6 horas
 */
export const sendJobNotifications = functions.pubsub
  .schedule('every 6 hours')
  .onRun(async (context) => {
    try {
      functions.logger.info('[EMAIL] Starting job notification send');

      const db = admin.firestore();

      // Obtiene todos los usuarios
      const usersSnapshot = await db.collection('users').get();

      let sentCount = 0;
      let errorCount = 0;

      for (const userDoc of usersSnapshot.docs) {
        try {
          const userId = userDoc.id;
          const userData = userDoc.data();

          // Obtiene preferencias del usuario
          const preferences = await getUserPreferences(userId);
          if (!preferences || preferences.emailFrequency === 'never') {
            continue;
          }

          // Verifica si debe enviar notificación hoy
          if (!shouldSendNotificationToday(preferences.emailFrequency)) {
            continue;
          }

          // Obtiene empleos válidos
          const validJobs = await getValidCleanJobs(200);
          if (validJobs.length === 0) {
            continue;
          }

          // Hace matching
          const matchedJobs = validJobs
            .map((job) => {
              const { score, reasons } = JobMatchingService.calculateMatchScore(
                job,
                preferences
              );
              return JobMatchingService.createMatchedJob(
                job,
                userId,
                score,
                reasons
              );
            })
            .filter((job) => job.matchScore >= 30); // Filtro mínimo de relevancia

          if (matchedJobs.length === 0) {
            continue;
          }

          // Ordena por score
          const topJobs = JobMatchingService.sortByScore(matchedJobs).slice(
            0,
            preferences.maxNotifications
          );

          // Envía email
          const result = await ResendService.sendJobNotification(
            preferences.notificationEmail,
            topJobs,
            userData.displayName || userData.email,
            preferences.notificationFormat
          );

          if (result.success) {
            // Guarda registro de notificación
            await saveEmailNotificationLog({
              id: `notification-${Date.now()}`,
              userId,
              userEmail: preferences.notificationEmail,
              jobIds: topJobs.map((job) => job.id || ''),
              jobCount: topJobs.length,
              subject: `${topJobs.length} nuevas ofertas de trabajo`,
              sentAt: new Date(),
              status: 'sent',
              resendMessageId: result.messageId,
            });

            sentCount++;
            functions.logger.info(
              `[EMAIL] Sent notification to user ${userId} with ${topJobs.length} jobs`
            );
          } else {
            errorCount++;
            functions.logger.error(
              `[EMAIL] Failed to send notification to user ${userId}:`,
              result.error
            );
          }
        } catch (error) {
          errorCount++;
          functions.logger.error(
            `[EMAIL] Error processing user ${userDoc.id}:`,
            error
          );
        }
      }

      functions.logger.info('[EMAIL] Job notification send completed', {
        sent: sentCount,
        errors: errorCount,
      });
    } catch (error) {
      functions.logger.error('[EMAIL] Error in sendJobNotifications:', error);
    }
  });

/**
 * Envía reporte semanal
 * Se ejecuta cada lunes a las 9 AM
 */
export const sendWeeklyJobReport = functions.pubsub
  .schedule('0 9 ? * MON')
  .timeZone('America/New_York')
  .onRun(async (context) => {
    try {
      functions.logger.info('[EMAIL] Starting weekly job report send');

      const db = admin.firestore();

      // Obtiene todos los usuarios
      const usersSnapshot = await db.collection('users').get();

      let sentCount = 0;

      for (const userDoc of usersSnapshot.docs) {
        try {
          const userId = userDoc.id;
          const userData = userDoc.data();

          // Obtiene preferencias del usuario
          const preferences = await getUserPreferences(userId);
          if (!preferences || preferences.emailFrequency !== 'weekly') {
            continue;
          }

          // Obtiene empleos válidos
          const validJobs = await getValidCleanJobs(100);
          if (validJobs.length === 0) {
            continue;
          }

          // Envía reporte
          const result = await ResendService.sendJobReport(
            preferences.notificationEmail,
            validJobs,
            userData.displayName || userData.email,
            'weekly'
          );

          if (result.success) {
            sentCount++;
            functions.logger.info(
              `[EMAIL] Sent weekly report to user ${userId}`
            );
          } else {
            functions.logger.error(
              `[EMAIL] Failed to send weekly report to user ${userId}:`,
              result.error
            );
          }
        } catch (error) {
          functions.logger.error(
            `[EMAIL] Error processing user ${userDoc.id}:`,
            error
          );
        }
      }

      functions.logger.info('[EMAIL] Weekly job report send completed', {
        sent: sentCount,
      });
    } catch (error) {
      functions.logger.error('[EMAIL] Error in sendWeeklyJobReport:', error);
    }
  });

/**
 * Envía reporte mensual
 * Se ejecuta el primer día de cada mes a las 9 AM
 */
export const sendMonthlyJobReport = functions.pubsub
  .schedule('0 9 1 * *')
  .timeZone('America/New_York')
  .onRun(async (context) => {
    try {
      functions.logger.info('[EMAIL] Starting monthly job report send');

      const db = admin.firestore();

      // Obtiene todos los usuarios
      const usersSnapshot = await db.collection('users').get();

      let sentCount = 0;

      for (const userDoc of usersSnapshot.docs) {
        try {
          const userId = userDoc.id;
          const userData = userDoc.data();

          // Obtiene preferencias del usuario
          const preferences = await getUserPreferences(userId);
          if (!preferences || preferences.emailFrequency !== 'monthly') {
            continue;
          }

          // Obtiene empleos válidos
          const validJobs = await getValidCleanJobs(100);
          if (validJobs.length === 0) {
            continue;
          }

          // Envía reporte
          const result = await ResendService.sendJobReport(
            preferences.notificationEmail,
            validJobs,
            userData.displayName || userData.email,
            'monthly'
          );

          if (result.success) {
            sentCount++;
            functions.logger.info(
              `[EMAIL] Sent monthly report to user ${userId}`
            );
          } else {
            functions.logger.error(
              `[EMAIL] Failed to send monthly report to user ${userId}:`,
              result.error
            );
          }
        } catch (error) {
          functions.logger.error(
            `[EMAIL] Error processing user ${userDoc.id}:`,
            error
          );
        }
      }

      functions.logger.info('[EMAIL] Monthly job report send completed', {
        sent: sentCount,
      });
    } catch (error) {
      functions.logger.error('[EMAIL] Error in sendMonthlyJobReport:', error);
    }
  });

/**
 * Determina si se debe enviar notificación hoy basándose en la frecuencia
 */
function shouldSendNotificationToday(frequency: string): boolean {
  // Para daily, siempre enviar
  if (frequency === 'daily') {
    return true;
  }

  // Para weekly, enviar solo los lunes
  if (frequency === 'weekly') {
    const today = new Date().getDay();
    return today === 1; // Lunes
  }

  // Para monthly, enviar solo el primer día del mes
  if (frequency === 'monthly') {
    const today = new Date().getDate();
    return today === 1;
  }

  return false;
}
