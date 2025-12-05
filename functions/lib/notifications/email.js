"use strict";
/**
 * Funciones para envío de notificaciones por email
 * Se ejecutan de forma programada o triggered
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendMonthlyJobReport = exports.sendWeeklyJobReport = exports.sendJobNotifications = void 0;
const functions = __importStar(require("firebase-functions"));
const resendService_1 = require("../services/resendService");
const firestoreService_1 = require("../services/firestoreService");
const jobMatchingService_1 = require("../services/jobMatchingService");
const admin = __importStar(require("firebase-admin"));
/**
 * Envía notificaciones de empleos a los usuarios según sus preferencias
 * Se ejecuta cada 6 horas
 */
exports.sendJobNotifications = functions.pubsub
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
                const preferences = await (0, firestoreService_1.getUserPreferences)(userId);
                if (!preferences || preferences.emailFrequency === 'never') {
                    continue;
                }
                // Verifica si debe enviar notificación hoy
                if (!shouldSendNotificationToday(preferences.emailFrequency)) {
                    continue;
                }
                // Obtiene empleos válidos
                const validJobs = await (0, firestoreService_1.getValidCleanJobs)(200);
                if (validJobs.length === 0) {
                    continue;
                }
                // Hace matching
                const matchedJobs = validJobs
                    .map((job) => {
                    const { score, reasons } = jobMatchingService_1.JobMatchingService.calculateMatchScore(job, preferences);
                    return jobMatchingService_1.JobMatchingService.createMatchedJob(job, userId, score, reasons);
                })
                    .filter((job) => job.matchScore >= 30); // Filtro mínimo de relevancia
                if (matchedJobs.length === 0) {
                    continue;
                }
                // Ordena por score
                const topJobs = jobMatchingService_1.JobMatchingService.sortByScore(matchedJobs).slice(0, preferences.maxNotifications);
                // Envía email
                const result = await resendService_1.ResendService.sendJobNotification(preferences.notificationEmail, topJobs, userData.displayName || userData.email, preferences.notificationFormat);
                if (result.success) {
                    // Guarda registro de notificación
                    await (0, firestoreService_1.saveEmailNotificationLog)({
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
                    functions.logger.info(`[EMAIL] Sent notification to user ${userId} with ${topJobs.length} jobs`);
                }
                else {
                    errorCount++;
                    functions.logger.error(`[EMAIL] Failed to send notification to user ${userId}:`, result.error);
                }
            }
            catch (error) {
                errorCount++;
                functions.logger.error(`[EMAIL] Error processing user ${userDoc.id}:`, error);
            }
        }
        functions.logger.info('[EMAIL] Job notification send completed', {
            sent: sentCount,
            errors: errorCount,
        });
    }
    catch (error) {
        functions.logger.error('[EMAIL] Error in sendJobNotifications:', error);
    }
});
/**
 * Envía reporte semanal
 * Se ejecuta cada lunes a las 9 AM
 */
exports.sendWeeklyJobReport = functions.pubsub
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
                const preferences = await (0, firestoreService_1.getUserPreferences)(userId);
                if (!preferences || preferences.emailFrequency !== 'weekly') {
                    continue;
                }
                // Obtiene empleos válidos
                const validJobs = await (0, firestoreService_1.getValidCleanJobs)(100);
                if (validJobs.length === 0) {
                    continue;
                }
                // Envía reporte
                const result = await resendService_1.ResendService.sendJobReport(preferences.notificationEmail, validJobs, userData.displayName || userData.email, 'weekly');
                if (result.success) {
                    sentCount++;
                    functions.logger.info(`[EMAIL] Sent weekly report to user ${userId}`);
                }
                else {
                    functions.logger.error(`[EMAIL] Failed to send weekly report to user ${userId}:`, result.error);
                }
            }
            catch (error) {
                functions.logger.error(`[EMAIL] Error processing user ${userDoc.id}:`, error);
            }
        }
        functions.logger.info('[EMAIL] Weekly job report send completed', {
            sent: sentCount,
        });
    }
    catch (error) {
        functions.logger.error('[EMAIL] Error in sendWeeklyJobReport:', error);
    }
});
/**
 * Envía reporte mensual
 * Se ejecuta el primer día de cada mes a las 9 AM
 */
exports.sendMonthlyJobReport = functions.pubsub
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
                const preferences = await (0, firestoreService_1.getUserPreferences)(userId);
                if (!preferences || preferences.emailFrequency !== 'monthly') {
                    continue;
                }
                // Obtiene empleos válidos
                const validJobs = await (0, firestoreService_1.getValidCleanJobs)(100);
                if (validJobs.length === 0) {
                    continue;
                }
                // Envía reporte
                const result = await resendService_1.ResendService.sendJobReport(preferences.notificationEmail, validJobs, userData.displayName || userData.email, 'monthly');
                if (result.success) {
                    sentCount++;
                    functions.logger.info(`[EMAIL] Sent monthly report to user ${userId}`);
                }
                else {
                    functions.logger.error(`[EMAIL] Failed to send monthly report to user ${userId}:`, result.error);
                }
            }
            catch (error) {
                functions.logger.error(`[EMAIL] Error processing user ${userDoc.id}:`, error);
            }
        }
        functions.logger.info('[EMAIL] Monthly job report send completed', {
            sent: sentCount,
        });
    }
    catch (error) {
        functions.logger.error('[EMAIL] Error in sendMonthlyJobReport:', error);
    }
});
/**
 * Determina si se debe enviar notificación hoy basándose en la frecuencia
 */
function shouldSendNotificationToday(frequency) {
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
//# sourceMappingURL=email.js.map