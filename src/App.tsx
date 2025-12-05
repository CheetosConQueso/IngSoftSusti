import React, { useState, useEffect } from 'react';
import {
  Home,
  BarChart2,
  Bell,
  Bookmark,
  User,
  LogOut,
  Settings,
  Monitor,
  Menu,
  Briefcase,
  Search,
} from 'lucide-react';
import { Role, UserSession } from '@/types';
import { useFirebaseAuth } from '@/firebase/firebase';
import { JobProvider } from '@/context/JobContext';

import LoginScreen from '@/screens/auth/LoginScreen';
import StudentHome from '@/screens/student/StudentHome';
import PreferencesScreen from '@/screens/student/PreferencesScreen';
import ProfileScreen from '@/screens/student/ProfileScreen';
import NotificationsScreen from '@/screens/student/NotificationsScreen';
import GuardadoScreen from '@/screens/student/GuardadoScreen';
import ReportsScreen from '@/screens/student/ReportsScreen';
import JobSearchScreen from '@/screens/student/JobSearchScreen';
import AdminDashboard from '@/screens/admin/AdminDashboard';
import RecruiterDashboard from '@/screens/recruiter/RecruiterDashboard';

type Screen =
  | 'home'
  | 'reports'
  | 'notifications'
  | 'saved'
  | 'profile'
  | 'preferences'
  | 'admin_dash'
  | 'recruiter_dash';

const App: React.FC = () => {
  const { currentUserSession, authLoading, userLogin, userLogout } = useFirebaseAuth();

  // El 'userRole' es derivado directamente de 'currentUserSession'
  // const [userRole, setUserRole] = useState<Role>(null); // <- Eliminado
  const userRole = currentUserSession?.role || null;

  const [currentScreen, setCurrentScreen] = useState<Screen>('home');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!authLoading) {
      if (currentUserSession) {
        // La pantalla se ajusta en base al rol de la sesión
        const role = currentUserSession.role;
        if (role === 'admin') setCurrentScreen('admin_dash');
        else if (role === 'recruiter') setCurrentScreen('recruiter_dash');
        else setCurrentScreen('home');
      } else {
        // Si no hay sesión, vuelve a la pantalla inicial
        setCurrentScreen('home');
      }
    }
  }, [currentUserSession, authLoading]);

  const handleLogin = (role: Role) => {
    // La lógica de login ahora solo llama a la función del hook.
    // La UI reaccionará automáticamente a los cambios en `currentUserSession`.
    (async () => {
      try {
        await userLogin(role);
      } catch (e) {
        console.error('Login failed', e);
      }
    })();
  };

  const handleLogout = () => {
    userLogout();
  };

  const SidebarItem = ({
    screen,
    icon: Icon,
    label,
  }: {
    screen: Screen;
    icon: any;
    label: string;
  }) => (
    <button
      onClick={() => {
        setCurrentScreen(screen);
        setIsMobileMenuOpen(false);
      }}
      className={`flex items-center w-full px-4 py-3 rounded-xl mb-2 transition-all duration-200 group ${
        currentScreen === screen
          ? 'bg-blue-100 text-blue-700 font-bold shadow-sm'
          : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
      }`}
    >
      <Icon size={20} className={`mr-3 ${currentScreen === screen ? 'stroke-[2.5px]' : ''}`} />
      {label}
    </button>
  );

  const NavItemMobile = ({
    screen,
    icon: Icon,
    label,
  }: {
    screen: Screen;
    icon: any;
    label: string;
  }) => (
    <button
      onClick={() => {
        setCurrentScreen(screen);
        setIsMobileMenuOpen(false);
      }}
      className={`flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors ${
        currentScreen === screen ? 'text-blue-600' : 'text-gray-400 hover:text-gray-600'
      }`}
    >
      <Icon size={24} strokeWidth={currentScreen === screen ? 2.5 : 2} />
      <span className="text-[10px] font-medium">{label}</span>
    </button>
  );

  const renderContent = () => {
    // El rol se deriva directamente de la sesión
    const role = currentUserSession?.role;

    if (authLoading) return null;
    
    // La condición para mostrar el login ahora es más simple
    if (!role) return <LoginScreen onLogin={handleLogin} />;
    
    if (role === 'admin') return <AdminDashboard />;
    if (role === 'recruiter') return <RecruiterDashboard />;

    // Contenido para el rol de 'student'
    switch (currentScreen) {
      case 'home':
        return <JobSearchScreen userEmail={currentUserSession?.email} />;
      case 'reports':
        return <ReportsScreen />;
      case 'preferences':
        return <PreferencesScreen />;
      case 'notifications':
        return <NotificationsScreen />;
      case 'profile':
        return <ProfileScreen onLogout={handleLogout} />;
      case 'saved':
        return <GuardadoScreen />;
      default:
        return <JobSearchScreen userEmail={currentUserSession?.email} />;
    }
  };

  if (authLoading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center">
          <svg
            className="animate-spin h-8 w-8 text-blue-600 mb-3"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            ></circle>
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            ></path>
          </svg>
          <p className="text-gray-600 font-medium">Cargando sesión...</p>
        </div>
      </div>
    );
  }

  // Si no hay sesión de usuario, se renderiza la pantalla de login.
  // `renderContent` se encarga de esto, por lo que el `if` aquí es redundante, 
  // pero lo mantenemos por claridad en el layout principal.
  if (!currentUserSession) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  // Layout principal para usuarios autenticados
  return (
    <JobProvider>
      <div className="flex h-screen w-screen bg-gray-100 font-sans">
        {/* --- Sidebar (Desktop) --- */}
        <aside className="hidden md:flex flex-col w-64 bg-white border-r border-gray-200 p-4">
          <div className="flex items-center mb-8">
            <Briefcase className="text-blue-600" size={32} />
            <h1 className="text-2xl font-bold text-gray-800 ml-2">ChapaTuChamba</h1>
          </div>
          <nav className="flex-1">
            {userRole === 'student' && (
              <>
                <SidebarItem screen="home" icon={Search} label="Buscar Empleos" />
                <SidebarItem screen="saved" icon={Bookmark} label="Guardados" />
                <SidebarItem screen="reports" icon={BarChart2} label="Reportes" />
                <SidebarItem screen="notifications" icon={Bell} label="Notificaciones" />
              </>
            )}
            {userRole === 'admin' && (
              <SidebarItem screen="admin_dash" icon={Monitor} label="Admin Dashboard" />
            )}
            {userRole === 'recruiter' && (
              <SidebarItem screen="recruiter_dash" icon={Briefcase} label="Recruiter Dashboard" />
            )}
          </nav>
          <div className="mt-auto">
            <SidebarItem screen="profile" icon={User} label="Mi Perfil" />
            <SidebarItem screen="preferences" icon={Settings} label="Preferencias" />
            <button
              onClick={handleLogout}
              className="flex items-center w-full px-4 py-3 text-gray-600 hover:bg-gray-100 rounded-lg"
            >
              <LogOut size={20} className="mr-3" />
              Cerrar Sesión
            </button>
          </div>
        </aside>

        {/* --- Main Content --- */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Header (opcional, para mobile) */}
          <header className="md:hidden flex items-center justify-between p-4 bg-white border-b">
            <h1 className="text-xl font-bold text-blue-600">ChapaTuChamba</h1>
            <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
              <Menu size={24} />
            </button>
          </header>
          <div className="flex-1 overflow-y-auto p-4 md:p-8">{renderContent()}</div>
        </main>

        {/* --- Bottom Nav (Mobile) --- */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t h-16 flex justify-around items-center shadow-inner">
          {userRole === 'student' && (
            <>
              <NavItemMobile screen="home" icon={Search} label="Buscar" />
              <NavItemMobile screen="saved" icon={Bookmark} label="Guardados" />
              <NavItemMobile screen="reports" icon={BarChart2} label="Reportes" />
              <NavItemMobile screen="profile" icon={User} label="Perfil" />
            </>
          )}
          {userRole === 'admin' && (
            <NavItemMobile screen="admin_dash" icon={Monitor} label="Admin" />
          )}
          {userRole === 'recruiter' && (
            <NavItemMobile screen="recruiter_dash" icon={Briefcase} label="Portal" />
          )}
        </nav>
      </div>
    </JobProvider>
  );
};

export default App;
