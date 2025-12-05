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
import { useEffect, useState } from 'react';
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
    if (docSnap.exists() && (docSnap.data() as any).role) {
      return (docSnap.data() as any).role as Role;
    } else {
      const defaultRole: Role = 'student';
      await setDoc(userRoleRef, { role: defaultRole }, { merge: true });
      return defaultRole;
    }
  } catch (e) {
    console.error("[FIREBASE] Error fetching user role, defaulting to 'student':", e);
    return 'student';
  }
};

export const useFirebaseAuth = () => {
  const [currentUserSession, setCurrentUserSession] = useState<UserSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    // If Firebase is not initialized (e.g., local dev without env), provide a local simulation
    if (!auth || !db) {
      try {
        const stored = typeof window !== 'undefined' ? localStorage.getItem('ctc_sim_user') : null;
        if (stored) {
          setCurrentUserSession(JSON.parse(stored) as UserSession);
          console.log('[AUTH] Using simulated local session from storage.');
        } else {
          console.log('[AUTH] Firebase not initialized — running in simulated auth mode.');
        }
      } catch (e) {
        console.warn('[AUTH] Error reading simulated session:', e);
      }
      setAuthLoading(false);
      return;
    }

    setPersistence(auth, inMemoryPersistence).catch((e) => console.warn('Persistence error:', e));
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const role = await getUserRole(user);
        const session: UserSession = {
          uid: user.uid,
          email: user.email || `anonymous-${user.uid.substring(0, 5)}@chapatuchamba.dev`,
          role: role,
        };
        setCurrentUserSession(session);
        console.log(`[AUTH] User session loaded: ${role}`);
      } else {
        setCurrentUserSession(null);
        console.log('[AUTH] No persistent user found. Showing Login screen.');
      }
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const userLogin = async (simulatedRole: Role) => {
    // If Firebase not available, simulate login locally
    if (!auth || !db) {
      const fakeSession: UserSession = {
        uid: `local-${Date.now()}`,
        email: `${simulatedRole}@local.chapatuchamba`,
        role: simulatedRole,
      };
      setCurrentUserSession(fakeSession);
      try {
        localStorage.setItem('ctc_sim_user', JSON.stringify(fakeSession));
      } catch (e) {
        /* ignore */
      }
      console.log(`[AUTH] Simulated login as ${simulatedRole}`);
      return;
    }

    try {
      const userCredential = await signInAnonymously(auth);
      const userRoleRef = doc(
        db,
        getPrivateCollectionPath(userCredential.user.uid, 'metadata'),
        'role'
      );
      await setDoc(userRoleRef, { role: simulatedRole }, { merge: true });
      console.log(`[AUTH] Anonymous user signed in, role set to: ${simulatedRole}`);
    } catch (e) {
      console.error('Login Error:', e);
    }
  };

  const userLogout = async () => {
    if (auth) {
      await signOut(auth);
    }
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
