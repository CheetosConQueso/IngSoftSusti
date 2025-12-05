"use strict";
/**
 * Servicio para almacenar y recuperar datos de Firestore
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
exports.saveRawJobs = saveRawJobs;
exports.saveCleanJobs = saveCleanJobs;
exports.saveMatchedJobs = saveMatchedJobs;
exports.getValidCleanJobs = getValidCleanJobs;
exports.getMatchedJobsForUser = getMatchedJobsForUser;
exports.saveUserPreferences = saveUserPreferences;
exports.getUserPreferences = getUserPreferences;
exports.saveEmailNotificationLog = saveEmailNotificationLog;
exports.getSyncStatus = getSyncStatus;
exports.updateSyncStatus = updateSyncStatus;
const admin = __importStar(require("firebase-admin"));
const functions = __importStar(require("firebase-functions"));
const firebase_1 = require("../core/firebase");
/**
 * Guarda empleos crudos en Firestore
 */
async function saveRawJobs(jobs) {
    try {
        const ids = [];
        for (const job of jobs) {
            const docRef = await firebase_1.db.collection('jobs_raw').add({
                ...job,
                fetchedAt: admin.firestore.Timestamp.fromDate(job.fetchedAt),
                createdAt: admin.firestore.Timestamp.fromDate(job.createdAt),
                postedDate: job.postedDate ? admin.firestore.Timestamp.fromDate(job.postedDate) : null,
                expiryDate: job.expiryDate ? admin.firestore.Timestamp.fromDate(job.expiryDate) : null,
            });
            ids.push(docRef.id);
        }
        functions.logger.info(`[FIRESTORE] Saved ${ids.length} raw jobs`);
        return ids;
    }
    catch (error) {
        functions.logger.error('[FIRESTORE] Error saving raw jobs:', error);
        throw error;
    }
}
/**
 * Guarda empleos limpios en Firestore
 */
async function saveCleanJobs(jobs) {
    try {
        const ids = [];
        for (const job of jobs) {
            const docRef = await firebase_1.db.collection('jobs_clean').add({
                ...job,
                fetchedAt: admin.firestore.Timestamp.fromDate(job.fetchedAt),
                createdAt: admin.firestore.Timestamp.fromDate(job.createdAt),
                validatedAt: admin.firestore.Timestamp.fromDate(job.validatedAt),
                postedDate: job.postedDate ? admin.firestore.Timestamp.fromDate(job.postedDate) : null,
                expiryDate: job.expiryDate ? admin.firestore.Timestamp.fromDate(job.expiryDate) : null,
                websiteCheckDate: job.websiteCheckDate
                    ? admin.firestore.Timestamp.fromDate(job.websiteCheckDate)
                    : null,
            });
            ids.push(docRef.id);
        }
        functions.logger.info(`[FIRESTORE] Saved ${ids.length} clean jobs`);
        return ids;
    }
    catch (error) {
        functions.logger.error('[FIRESTORE] Error saving clean jobs:', error);
        throw error;
    }
}
/**
 * Guarda empleos personalizados para un usuario
 */
async function saveMatchedJobs(userId, jobs) {
    try {
        const ids = [];
        for (const job of jobs) {
            const docRef = await firebase_1.db.collection('jobs_matched').add({
                ...job,
                userId,
                fetchedAt: admin.firestore.Timestamp.fromDate(job.fetchedAt),
                createdAt: admin.firestore.Timestamp.fromDate(job.createdAt),
                validatedAt: admin.firestore.Timestamp.fromDate(job.validatedAt),
                postedDate: job.postedDate ? admin.firestore.Timestamp.fromDate(job.postedDate) : null,
                expiryDate: job.expiryDate ? admin.firestore.Timestamp.fromDate(job.expiryDate) : null,
                websiteCheckDate: job.websiteCheckDate
                    ? admin.firestore.Timestamp.fromDate(job.websiteCheckDate)
                    : null,
            });
            ids.push(docRef.id);
        }
        functions.logger.info(`[FIRESTORE] Saved ${ids.length} matched jobs for user ${userId}`);
        return ids;
    }
    catch (error) {
        functions.logger.error('[FIRESTORE] Error saving matched jobs:', error);
        throw error;
    }
}
/**
 * Obtiene empleos limpios válidos
 */
async function getValidCleanJobs(pageSize = 100) {
    try {
        const snapshot = await firebase_1.db
            .collection('jobs_clean')
            .where('isValid', '==', true)
            .orderBy('createdAt', 'desc')
            .limit(pageSize)
            .get();
        return snapshot.docs.map((doc) => {
            const data = doc.data();
            return {
                id: doc.id,
                ...data,
                fetchedAt: data.fetchedAt?.toDate?.() || new Date(),
                createdAt: data.createdAt?.toDate?.() || new Date(),
                validatedAt: data.validatedAt?.toDate?.() || new Date(),
                postedDate: data.postedDate?.toDate?.() || undefined,
                expiryDate: data.expiryDate?.toDate?.() || undefined,
                websiteCheckDate: data.websiteCheckDate?.toDate?.() || undefined,
            };
        });
    }
    catch (error) {
        functions.logger.error('[FIRESTORE] Error getting valid clean jobs:', error);
        return [];
    }
}
/**
 * Obtiene empleos personalizados para un usuario
 */
async function getMatchedJobsForUser(userId, pageSize = 50) {
    try {
        const snapshot = await firebase_1.db
            .collection('jobs_matched')
            .where('userId', '==', userId)
            .orderBy('matchScore', 'desc')
            .limit(pageSize)
            .get();
        return snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
        }));
    }
    catch (error) {
        functions.logger.error(`[FIRESTORE] Error getting matched jobs for user ${userId}:`, error);
        return [];
    }
}
/**
 * Guarda preferencias de usuario
 */
async function saveUserPreferences(preferences) {
    try {
        await firebase_1.db.collection('user_preferences').doc(preferences.userId).set({
            ...preferences,
            updatedAt: admin.firestore.Timestamp.fromDate(preferences.updatedAt),
            createdAt: admin.firestore.Timestamp.fromDate(preferences.createdAt),
        });
        functions.logger.info(`[FIRESTORE] Saved preferences for user ${preferences.userId}`);
    }
    catch (error) {
        functions.logger.error('[FIRESTORE] Error saving user preferences:', error);
        throw error;
    }
}
/**
 * Obtiene preferencias de usuario
 */
async function getUserPreferences(userId) {
    try {
        const docSnap = await firebase_1.db.collection('user_preferences').doc(userId).get();
        if (!docSnap.exists) {
            return null;
        }
        const data = docSnap.data();
        return {
            ...data,
            updatedAt: data.updatedAt?.toDate?.() || new Date(),
            createdAt: data.createdAt?.toDate?.() || new Date(),
        };
    }
    catch (error) {
        functions.logger.error(`[FIRESTORE] Error getting preferences for user ${userId}:`, error);
        return null;
    }
}
/**
 * Guarda un registro de notificación enviada
 */
async function saveEmailNotificationLog(log) {
    try {
        const docRef = await firebase_1.db.collection('notification_logs').add({
            ...log,
            sentAt: admin.firestore.Timestamp.fromDate(log.sentAt),
        });
        functions.logger.info(`[FIRESTORE] Saved notification log for user ${log.userId}`);
        return docRef.id;
    }
    catch (error) {
        functions.logger.error('[FIRESTORE] Error saving notification log:', error);
        throw error;
    }
}
/**
 * Obtiene el estado de sincronización
 */
async function getSyncStatus(sourceId) {
    try {
        const docSnap = await firebase_1.db.collection('sync_status').doc(sourceId).get();
        if (!docSnap.exists) {
            return null;
        }
        const data = docSnap.data();
        return {
            ...data,
            lastSyncTime: data.lastSyncTime?.toDate?.() || new Date(),
            nextSyncTime: data.nextSyncTime?.toDate?.() || new Date(),
        };
    }
    catch (error) {
        functions.logger.error(`[FIRESTORE] Error getting sync status:`, error);
        return null;
    }
}
/**
 * Actualiza el estado de sincronización
 */
async function updateSyncStatus(status) {
    try {
        await firebase_1.db.collection('sync_status').doc(status.id).set({
            ...status,
            lastSyncTime: admin.firestore.Timestamp.fromDate(status.lastSyncTime),
            nextSyncTime: admin.firestore.Timestamp.fromDate(status.nextSyncTime),
        });
        functions.logger.info(`[FIRESTORE] Updated sync status for source ${status.sourceName}`);
    }
    catch (error) {
        functions.logger.error('[FIRESTORE] Error updating sync status:', error);
        throw error;
    }
}
//# sourceMappingURL=firestoreService.js.map