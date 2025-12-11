import { initializeApp, getApp, getApps } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signOut,
  User,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getFunctions } from 'firebase/functions';
import { getStorage } from 'firebase/storage';
import { useState, useEffect } from 'react';
import { Role, UserSession } from '@/types';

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

// TODO: Pega aquí tus credenciales de Firebase.
// Estas claves son públicas y seguras de exponer en el frontend.
const firebaseConfig = {
  apiKey: 'AIzaSyBTFeZb2YghE21teJcC475Tm9a0ybfF2Xg',
  authDomain: 'chapatuchamba-cdd3a.firebaseapp.com',
  projectId: 'chapatuchamba-cdd3a',
  storageBucket: 'chapatuchamba-cdd3a.appspot.com',
  messagingSenderId: '640735978088',
  appId: '1:640735978088:web:ae416ed336a03e41a5d1dd',
};

// Inicializa Firebase solo si no ha sido inicializado antes.
// Esto previene errores durante el Hot Module Replacement (HMR) en desarrollo.
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const functions = getFunctions(app, 'us-central1');

/**
 * Hook personalizado para gestionar el estado de autenticación de Firebase.
 * Proporciona la sesión del usuario actual, el estado de carga y funciones para iniciar/cerrar sesión.
 */
export const useFirebaseAuth = () => {
  const [currentUserSession, setCurrentUserSession] = useState<UserSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user: User | null) => {
      if (user) {
        try {
          // Forzamos la actualización del token para obtener los claims más recientes.
          const tokenResult = await user.getIdTokenResult(true);
          // Los custom claims (como el rol) se encuentran en el objeto `claims`.
          const role = (tokenResult.claims.role as Role) || 'student'; // Por defecto, rol de estudiante.

          console.log(`[AUTH] Sesión hidratada: el rol es ${role}`);
          setCurrentUserSession({
            uid: user.uid,
            email: user.email || '',
            role: role,
          });
        } catch (error) {
          console.error('[AUTH] Error al obtener custom claims:', error);
          // Si fallan los claims, se establece una sesión básica.
          setCurrentUserSession({
            uid: user.uid,
            email: user.email || '',
            role: 'student',
          });
        }
      } else {
        console.log('[AUTH] No se detectó ningún usuario.');
        setCurrentUserSession(null);
      }
      setAuthLoading(false);
    });

    // Limpiar la suscripción al desmontar el componente para evitar fugas de memoria.
    return () => unsubscribe();
  }, []);

  // Esta función de login está diseñada para funcionar con los botones de roles de tu LoginScreen.
  // Utiliza cuentas de prueba predefinidas. ¡Reemplaza estas credenciales con las de tus usuarios de prueba!
  const userLogin = async (role: Role) => {
    const credentials = {
      student: { email: 'student@test.com', password: 'password123' },
      recruiter: { email: 'recruiter@test.com', password: 'password123' },
      admin: { email: 'admin@test.com', password: 'password123' },
    };

    if (!role || !credentials[role])
      throw new Error('Rol de usuario no válido para el inicio de sesión.');

    await signInWithEmailAndPassword(auth, credentials[role].email, credentials[role].password);
  };

  const userLogout = () => signOut(auth);

  return { currentUserSession, authLoading, userLogin, userLogout };
};

/**
 * Nombres de las colecciones principales en Firestore.
 */
export const collections = {
  JOBS: 'jobs',
  USERS: 'users',
  EMAIL_LOGS: 'email_logs',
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
