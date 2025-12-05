/**
 * Inicialización de Firebase Admin SDK para Cloud Functions
 * Se ejecuta una sola vez al iniciar las funciones
 */
import * as admin from 'firebase-admin';
export declare const db: admin.firestore.Firestore;
export declare const auth: admin.auth.Auth;
export declare const storage: admin.storage.Storage;
export declare const collections: {
    USERS: string;
    JOBS_RAW: string;
    JOBS_CLEAN: string;
    JOBS_MATCHED: string;
    JOB_SOURCES_RAW: string;
    JOB_SOURCES_CLEAN: string;
    USER_PREFERENCES: string;
    SAVED_JOBS: string;
    EMAIL_NOTIFICATIONS: string;
    NOTIFICATION_LOGS: string;
    ADMIN_SETTINGS: string;
    SYNC_STATUS: string;
};
