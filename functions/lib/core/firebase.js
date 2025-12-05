'use strict';
/**
 * Inicialización de Firebase Admin SDK para Cloud Functions
 * Se ejecuta una sola vez al iniciar las funciones
 */
var __createBinding =
  (this && this.__createBinding) ||
  (Object.create
    ? function (o, m, k, k2) {
        if (k2 === undefined) k2 = k;
        var desc = Object.getOwnPropertyDescriptor(m, k);
        if (!desc || ('get' in desc ? !m.__esModule : desc.writable || desc.configurable)) {
          desc = {
            enumerable: true,
            get: function () {
              return m[k];
            },
          };
        }
        Object.defineProperty(o, k2, desc);
      }
    : function (o, m, k, k2) {
        if (k2 === undefined) k2 = k;
        o[k2] = m[k];
      });
var __setModuleDefault =
  (this && this.__setModuleDefault) ||
  (Object.create
    ? function (o, v) {
        Object.defineProperty(o, 'default', { enumerable: true, value: v });
      }
    : function (o, v) {
        o['default'] = v;
      });
var __importStar =
  (this && this.__importStar) ||
  (function () {
    var ownKeys = function (o) {
      ownKeys =
        Object.getOwnPropertyNames ||
        function (o) {
          var ar = [];
          for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
          return ar;
        };
      return ownKeys(o);
    };
    return function (mod) {
      if (mod && mod.__esModule) return mod;
      var result = {};
      if (mod != null)
        for (var k = ownKeys(mod), i = 0; i < k.length; i++)
          if (k[i] !== 'default') __createBinding(result, mod, k[i]);
      __setModuleDefault(result, mod);
      return result;
    };
  })();
Object.defineProperty(exports, '__esModule', { value: true });
exports.collections = exports.storage = exports.auth = exports.db = void 0;
const admin = __importStar(require('firebase-admin'));
const fs_1 = require('fs');
const path_1 = require('path');
// Intenta cargar el service account desde el archivo
let serviceAccount;
try {
  const serviceAccountPath = (0, path_1.join)(
    __dirname,
    '../../chapatuchamba-cdd3a-545236e49c03.json'
  );
  serviceAccount = JSON.parse((0, fs_1.readFileSync)(serviceAccountPath, 'utf-8'));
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
exports.db = admin.firestore();
exports.auth = admin.auth();
exports.storage = admin.storage();
// Configuración de colecciones
exports.collections = {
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
//# sourceMappingURL=firebase.js.map
