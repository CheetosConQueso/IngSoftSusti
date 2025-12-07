import { initializeApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  Auth,
  signInAnonymously,
  onAuthStateChanged,
  User,
  signOut,
  setPersistence,
  inMemoryPersistence,
} from 'firebase/auth';
import { getFirestore, Firestore, doc, setDoc, getDoc } from 'firebase/firestore';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import { getAnalytics, Analytics } from 'firebase/analytics';
import { useEffect, useState, useRef } from 'react';
import { UserSession, Role } from '../types';

let app: FirebaseApp | undefined;
let auth: Auth | undefined;
let db: Firestore | undefined;
let storage: FirebaseStorage | undefined;
let analytics: Analytics | undefined;
let appId: string = 'default-app-id';

// Read Vite env safely (works in browser build and during SSR)
const env = (import.meta as any)?.env || {};

// Configuración de Firebase - usa variables de entorno
const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || 'AIzaSyAkJi-L2zJvVGLQNk8LqL8_YEZ7_KXv8Zs',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || 'chapatuchamba-cdd3a.firebaseapp.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID || 'chapatuchamba-cdd3a',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || 'chapatuchamba-cdd3a.appspot.com',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '449025667820',
  appId: env.VITE_FIREBASE_APP_ID || '1:449025667820:web:abcd1234efgh5678ijkl9012',
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID,
};

// Initialize only in browser and if config looks valid
try {
  const hasApiKey = typeof firebaseConfig.apiKey === 'string' && firebaseConfig.apiKey.length > 0;
  const isBrowser = typeof window !== 'undefined';
  if (hasApiKey && isBrowser) {
    app = initializeApp(firebaseConfig as any);
    auth = getAuth(app);
    db = getFirestore(app);
    storage = getStorage(app);
    if (firebaseConfig.measurementId) {
      try {
        analytics = getAnalytics(app);
      } catch (e) {
        console.warn('[FIREBASE] Analytics init failed:', e);
      }
    }
    appId = firebaseConfig.projectId || appId;
    console.log('[FIREBASE] Initialized using environment variables for chapatuchamba-cdd3a.');
    (window as any).db = db;
    (window as any).auth = auth;
    (window as any).storage = storage;
    (window as any).__app_id = appId;
  } else {
    if (!isBrowser) console.warn('[FIREBASE] Not initializing Firebase: non-browser environment.');
    else console.warn('[FIREBASE] Not initializing Firebase: missing configuration in env.');
  }
} catch (e) {
  console.error('[FIREBASE] Error initializing Firebase:', e);
}

export const getPrivateCollectionPath = (userId: string, collectionName: string): string => {
  const currentAppId = (typeof window !== 'undefined' && (window as any).__app_id) || appId;
  return `/artifacts/${currentAppId}/users/${userId}/${collectionName}`;
};

export const getPublicCollectionPath = (collectionName: string): string => {
  const currentAppId = (window as any).__app_id || appId;
  return `/artifacts/${currentAppId}/public/data/${collectionName}`;
};

const getUserRole = async (user: User): Promise<Role> => {
  if (!db) return 'student';
  const userRoleRef = doc(db, getPrivateCollectionPath(user.uid, 'metadata'), 'role');
  try {
    const docSnap = await getDoc(userRoleRef);
    // La función ahora es de solo lectura. Si no existe el rol, devuelve 'student' pero no escribe.
    if (docSnap.exists() && docSnap.data()?.role) {
      return docSnap.data().role as Role;
    }
    return 'student'; // Devuelve el rol por defecto si no se encuentra.
  } catch (e) {
    console.error("[FIREBASE] Error fetching user role, defaulting to 'student':", e);
    return 'student';
  }
};

export const useFirebaseAuth = () => {
  const [currentUserSession, setCurrentUserSession] = useState<UserSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const selectedRoleRef = useRef<Role>(null);

  useEffect(() => {
    if (!auth || !db) {
      setAuthLoading(false);
      return;
    }

    setPersistence(auth, inMemoryPersistence).catch((e) => console.warn('Persistence error:', e));

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      try {
        if (user) {
          // Si se acaba de seleccionar un rol (durante el login), úsalo. Si no, búscalo en la BD.
          const role = selectedRoleRef.current || (await getUserRole(user));
          selectedRoleRef.current = null; // Limpiar la referencia después de usarla

          const session: UserSession = {
            uid: user.uid,
            email: user.email || `anonymous-${user.uid.substring(0, 5)}@chapatuchamba.dev`,
            role: role,
          };
          setCurrentUserSession(session);
          console.log(`[AUTH] Sesión hidratada: el rol es ${role}`);
        } else {
          setCurrentUserSession(null);
          console.log('[AUTH] No se detectó ningún usuario.');
        }
      } catch (e) {
        console.error('[AUTH] Error en onAuthStateChanged:', e);
        setCurrentUserSession(null);
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const userLogin = async (selectedRole: Role) => {
    try {
      setAuthLoading(true);
      selectedRoleRef.current = selectedRole; // Guardar el rol para que onAuthStateChanged lo use
      if (!auth || !db) return; // Salir si Firebase no está inicializado

      const userCredential = await signInAnonymously(auth);
      const user = userCredential.user;

      // Guardar el rol en la base de datos para futuras sesiones
      const userRoleRef = doc(db, getPrivateCollectionPath(user.uid, 'metadata'), 'role');
      await setDoc(userRoleRef, { role: selectedRole }, { merge: true });
      // onAuthStateChanged se encargará de crear la sesión.
      console.log(`[AUTH] userLogin activado para el rol: ${selectedRole}.`);
    } catch (e) {
      console.error('Login Error:', e);
      selectedRoleRef.current = null; // Limpiar en caso de error
      setAuthLoading(false);
    }
  };

  const userLogout = async () => {
    if (!auth) {
      // Manejo del modo simulado
      setCurrentUserSession(null);
      return;
    }
    await signOut(auth);
    // onAuthStateChanged se encargará de establecer la sesión a null.
  };

  return { currentUserSession, authLoading, userLogin, userLogout, db, auth, storage, appId };
};

export { db, auth, storage, analytics, appId };

// Nombres de colecciones usados por la app
export const collections = {
  USERS: 'users',
  SAVED_JOBS: 'savedJobs',
  EMAIL_LOGS: 'emailLogs',
  JOBS: 'jobs',
  JOB_SEARCHES: 'jobSearches',
};
