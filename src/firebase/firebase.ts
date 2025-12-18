import { initializeApp, getApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getFunctions } from 'firebase/functions';
import { getStorage } from 'firebase/storage';

// --- Tipos de Datos Compartidos ---

export interface JobListing {
  id: string;
  title: string;
  company: string;
  location: string;
  salary?: {
    min?: number; // Hacemos min opcional para coincidir con functions/src/utils/types.ts
    max?: number; // Hacemos max opcional para coincidir con functions/src/utils/types.ts
    currency: string;
  };
  description?: string;
  jobUrl: string;
  postedAt?: Date;
  employmentType?: string;
  skills?: string[];
  /** Campo interno para optimizar búsquedas. Contiene un array de palabras clave en minúsculas. */
  _searchKeywords?: string[];
}

// Las credenciales de Firebase ahora se cargan desde variables de entorno
// para mayor seguridad, usando el prefijo VITE_ como requiere Vite.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Inicializa Firebase solo si no ha sido inicializado antes.
// Esto previene errores durante el Hot Module Replacement (HMR) en desarrollo.
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const functions = getFunctions(app, 'us-central1');

/**
 * Nombres de las colecciones principales en Firestore.
 */
export const collections = {
  JOBS: 'jobs',
  USERS: 'users',
};

/**
 * Devuelve la ruta a una colección pública.
 * @param collectionName El nombre de la colección.
 * @returns La ruta completa de la colección.
 */
export const getPublicCollectionPath = (collectionName: string): string => {
  return collectionName;
};

/**
 * Devuelve la ruta a una subcolección privada de un usuario.
 * @param userId El ID del usuario.
 * @param collectionName El nombre de la subcolección.
 * @returns La ruta completa de la subcolección.
 */
export const getPrivateCollectionPath = (userId: string, collectionName: string): string => {
  return `users/${userId}/${collectionName}`;
};

export default app;
