/**
 * Inicialización de Firebase Admin SDK para Cloud Functions
 * Se ejecuta una sola vez al iniciar las funciones
 */

import * as admin from 'firebase-admin';
import { readFileSync } from 'fs';
import { join } from 'path';

// Intenta cargar el service account desde el archivo
let serviceAccount: any;

try {
  const serviceAccountPath = join(__dirname, '../../chapatuchamba-cdd3a-545236e49c03.json');
  serviceAccount = JSON.parse(readFileSync(serviceAccountPath, 'utf-8'));
} catch (error) {
  console.warn('[FIREBASE] Service account file not found, will use default credentials');
  // Firebase CLI inyecta credenciales automáticamente en producción
}

// Inicializa Firebase Admin si no está ya inicializado
if (!admin.apps.length) {
  if (serviceAccount) {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId: serviceAccount.project_id,
    });
  } else {
    // En Firebase hosting, usa las credenciales por defecto
    admin.initializeApp();
  }
}

// Exporta los servicios inicializados
export const db: admin.firestore.Firestore = admin.firestore();
export const auth: admin.auth.Auth = admin.auth();
export const storage: admin.storage.Storage = admin.storage();

// Configuración de colecciones
export const collections = {
  USERS: 'users',
  JOBS_RAW: 'jobs_raw',
  JOBS_CLEAN: 'jobs_clean',
  JOBS_MATCHED: 'jobs_matched',
  JOB_SOURCES_RAW: 'job_sources_raw',
  JOB_SOURCES_CLEAN: 'job_sources_clean',
  USER_PREFERENCES: 'user_preferences',
  SAVED_JOBS: 'saved_jobs',
  EMAIL_NOTIFICATIONS: 'email_notifications',
  NOTIFICATION_LOGS: 'notification_logs',
  ADMIN_SETTINGS: 'admin_settings',
  SYNC_STATUS: 'sync_status',
};

console.log('[FIREBASE] Admin SDK initialized successfully');
