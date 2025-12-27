import React, { createContext, useState, useEffect, useContext, ReactNode } from 'react';
import { getAuth, onAuthStateChanged, signOut } from 'firebase/auth';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import app from '../firebase/firebase';

// Define la estructura de la sesión de usuario personalizada que tu app espera
export interface UserSession {
  uid: string;
  email: string | null;
  role: 'user' | 'admin' | null;
  displayName: string | null;
  // Agrega aquí otras propiedades que necesites
}

interface AuthContextType {
  currentUserSession: UserSession | null;
  loading: boolean;
  userLogout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  currentUserSession: null,
  loading: true,
  userLogout: async () => {},
});

const auth = getAuth(app);
const db = getFirestore(app);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentUserSession, setCurrentUserSession] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        // Usuario autenticado, ahora buscamos su perfil para obtener el rol
        const userDocRef = doc(db, 'users', firebaseUser.uid);
        const userDoc = await getDoc(userDocRef);

        if (userDoc.exists()) {
          const userData = userDoc.data();
          const session: UserSession = {
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            role: userData.role || 'user', // Rol por defecto 'user'
            displayName: firebaseUser.displayName,
          };
          console.log(`[AuthContext] Sesión hidratada para ${session.email}, rol: ${session.role}`);

          // --- DEBUG: Imprimir el ID Token en la consola ---
          firebaseUser.getIdToken().then((idToken) => {
            console.log('[DEBUG] Firebase ID Token:', idToken);
          });
          // --- Fin del código de DEBUG ---

          setCurrentUserSession(session);
        } else {
          // Caso donde el usuario está en Firebase Auth pero no tiene perfil en Firestore
          console.error(`[AuthContext] Error: Usuario autenticado con UID ${firebaseUser.uid} pero sin perfil en Firestore. Cerrando sesión.`);
          signOut(auth); // Esto disparará de nuevo onAuthStateChanged con `null`
          setCurrentUserSession(null);
        }
      } else {
        // Usuario no autenticado
        setCurrentUserSession(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const userLogout = async () => {
    // El listener onAuthStateChanged se encargará de limpiar el estado de la sesión.
    await auth.signOut();
  };

  const value = {
    currentUserSession,
    loading,
    userLogout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  return useContext(AuthContext);
};
