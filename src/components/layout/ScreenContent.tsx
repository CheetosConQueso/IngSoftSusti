// old path: src/components/layout/ScreenContent.tsx
// new path: src/components/layout/ScreenContent.tsx
// Comentario: Se han actualizado las rutas de importación para reflejar el cambio de 'screens/student' a 'screens/user' y el renombramiento de 'GuardadoScreen'.

import React from 'react';
import { Screen, UserSession } from '@/types';

// Importa todas las pantallas que se possono renderizar en el layout principal
import AdminDashboard from '@/screens/admin/AdminDashboardScreen';
import JobSearchScreen from '@/screens/user/JobSearchScreen';
import PreferencesScreen from '@/screens/user/PreferencesScreen';
import ProfileScreen from '@/screens/user/ProfileScreen';
import SavedJobsScreen from '@/screens/user/SavedJobsScreen';
import NotificationsScreen from '@/screens/user/NotificationsScreen';

interface ScreenContentProps {
  currentScreen: Screen;
  currentUserSession: UserSession;
  handleLogout: () => void;
}

const ScreenContent: React.FC<ScreenContentProps> = ({
  currentScreen,
  currentUserSession,
  handleLogout,
}) => {
  // Usamos un switch para renderizar el componente correcto con las props correctas.
  // Esto es más seguro en cuanto a tipos y más explícito que un mapa genérico.
  switch (currentScreen) {
    case 'user_home':
      return <JobSearchScreen />;
    case 'saved':
      return <SavedJobsScreen />;
    case 'profile':
      // Pasamos `handleLogout` a la prop `onLogout` que espera ProfileScreen.
      return <ProfileScreen onLogout={handleLogout} />;
    case 'preferences':
      return <PreferencesScreen />;
    case 'notifications':
      return <NotificationsScreen />;
    case 'admin_dash':
      // Pasamos la sesión del usuario al dashboard de admin, que puede necesitarla.
      return <AdminDashboard currentUserSession={currentUserSession} />;
  }

  // Fallback para cualquier pantalla no implementada
  return <div>Pantalla &quot;{currentScreen}&quot; no encontrada.</div>;
};

export default ScreenContent;
