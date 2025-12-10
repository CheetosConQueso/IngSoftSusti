import React from 'react';
import { Screen, UserSession } from '@/types';

// Importa todas las pantallas que se possono renderizar en el layout principal
import AdminDashboard from '@/screens/admin/AdminDashboard';
import JobSearchScreen from '@/screens/student/JobSearchScreen';
import NotificationsScreen from '@/screens/student/NotificationsScreen';
import PreferencesScreen from '@/screens/student/PreferencesScreen';
import ProfileScreen from '@/screens/student/ProfileScreen';
import RecruiterDashboard from '@/screens/recruiter/RecruiterDashboard';
import ReportsScreen from '@/screens/student/ReportsScreen';
import GuardadoScreen from '@/screens/student/GuardadoScreen';

interface ScreenContentProps {
  currentScreen: Screen;
  currentUserSession: UserSession;
  handleLogout: () => void;
}

// Un mapa para renderizar la pantalla correcta de forma limpia y escalable.
const screenMap: { [key in Screen]?: React.ComponentType<Omit<ScreenContentProps, 'currentScreen'>> } = {
  student_home: JobSearchScreen,
  saved: GuardadoScreen,
  reports: ReportsScreen,
  notifications: NotificationsScreen,
  profile: ProfileScreen,
  preferences: PreferencesScreen,
  admin_dash: AdminDashboard,
  recruiter_dash: RecruiterDashboard,
};

const ScreenContent: React.FC<ScreenContentProps> = ({ currentScreen, ...props }) => {
  const ScreenComponent = screenMap[currentScreen];

  if (ScreenComponent) {
    // Pasa todas las props restantes (currentUserSession, handleLogout) a la pantalla
    return <ScreenComponent {...props} />;
  }

  // Fallback para cualquier pantalla no implementada
  return <div>Pantalla &quot;{currentScreen}&quot; no encontrada.</div>;
};

export default ScreenContent;