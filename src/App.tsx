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

  const [userRole, setUserRole] = useState<Role>(null);
  const [currentScreen, setCurrentScreen] = useState<Screen>('home');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!authLoading) {
      if (currentUserSession) {
        const role = currentUserSession.role;
        setUserRole(role);

        if (role === 'admin') setCurrentScreen('admin_dash');
        else if (role === 'recruiter') setCurrentScreen('recruiter_dash');
        else setCurrentScreen('home');
      } else {
        setUserRole(null);
        setCurrentScreen('home');
      }
    }
  }, [currentUserSession, authLoading]);

  const handleLogin = (role: Role) => {
    (async () => {
      try {
        await userLogin(role);
        // optimistic UI: set role immediately so layout switches while auth finishes
        setUserRole(role);
        if (role === 'admin') setCurrentScreen('admin_dash');
        else if (role === 'recruiter') setCurrentScreen('recruiter_dash');
        else setCurrentScreen('home');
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
    if (authLoading) return null;
    if (!currentUserSession || !userRole) return <LoginScreen onLogin={handleLogin} />;
    if (userRole === 'admin') return <AdminDashboard />;
    if (userRole === 'recruiter') return <RecruiterDashboard />;

    switch (currentScreen) {
      // Consolidado: 'home' ahora muestra la pantalla de búsqueda/exploración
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

  if (!userRole) return <LoginScreen onLogin={handleLogin} />;

  return (
    <JobProvider currentUserSession={currentUserSession}>
      <div className="flex h-screen w-screen bg-[#F3F4F6] overflow-hidden font-sans text-slate-800">
        <aside className="hidden md:flex flex-col w-72 bg-white border-r border-gray-100 h-full p-6 shadow-xl shadow-gray-100/50 z-10 relative shrink-0">
          <div className="flex items-center gap-3 mb-10 px-2">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white font-extrabold text-xl shadow-lg shadow-blue-600/30">
              C
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-blue-800 tracking-tight leading-none">
                ChapaTu
                <br />
                Chamba
              </h1>
            </div>
          </div>
          <nav className="flex-1 space-y-1 overflow-y-auto pr-2 custom-scrollbar">
            {userRole === 'student' ? (
              <>
                <p className="px-4 text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 mt-2">
                  Principal
                </p>
                <SidebarItem screen="home" icon={Home} label="Explorar Empleos" />
                <SidebarItem screen="reports" icon={BarChart2} label="Reportes de Mercado" />
                <SidebarItem screen="saved" icon={Bookmark} label="Guardados" />

                {/* Búsqueda consolidada en 'Explorar Empleos' */}

                <p className="px-4 text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 mt-6">
                  Cuenta
                </p>
                <SidebarItem screen="preferences" icon={Settings} label="Preferencias" />
                <SidebarItem screen="notifications" icon={Bell} label="Notificaciones" />
                <SidebarItem screen="profile" icon={User} label="Mi Perfil" />
              </>
            ) : userRole === 'admin' ? (
              <SidebarItem screen="admin_dash" icon={Monitor} label="Panel de Administración" />
            ) : userRole === 'recruiter' ? (
              <SidebarItem screen="recruiter_dash" icon={Briefcase} label="Panel de Reclutador" />
            ) : null}
          </nav>
          {userRole === 'student' && (
            <div className="mt-6 p-4 rounded-xl bg-blue-50 border border-blue-100 text-sm text-blue-700 font-medium">
              ¿Eres empresa?{' '}
              <a href="#" className="font-bold underline hover:text-blue-800 transition-colors">
                Regístrate como Reclutador
              </a>
            </div>
          )}

          <div className="mt-auto pt-6 border-t border-gray-100">
            <button
              onClick={handleLogout}
              className="flex items-center w-full px-4 py-3 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors group"
            >
              <LogOut size={18} className="mr-3 group-hover:scale-110 transition-transform" />
              <span className="font-medium">Cerrar Sesión</span>
            </button>
          </div>
        </aside>

        <main className="flex-1 h-full overflow-hidden relative flex flex-col w-full">
          <header className="md:hidden h-16 bg-white border-b border-gray-200 flex items-center justify-between px-4 z-20 shrink-0 sticky top-0">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold">
                C
              </div>
              <span className="font-bold text-blue-800 text-lg">ChapaTuChamba</span>
            </div>
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <Menu size={24} />
            </button>
          </header>
          <div className="flex-1 overflow-y-auto custom-scrollbar pb-20 md:pb-0 bg-[#F3F4F6]">
            {renderContent()}
          </div>
        </main>

        {userRole === 'student' && (
          <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 h-16 pb-safe flex justify-around items-center z-50 px-2 shadow-[0_-4px_10px_rgba(0,0,0,0.08)]">
            <NavItemMobile screen="home" icon={Home} label="Inicio" />

            <NavItemMobile screen="saved" icon={Bookmark} label="Guardados" />
            <NavItemMobile screen="preferences" icon={Settings} label="Ajustes" />
            <NavItemMobile screen="profile" icon={User} label="Perfil" />
          </nav>
        )}

        {isMobileMenuOpen && (
          <div
            className="md:hidden fixed inset-0 z-40 bg-black/50"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <aside
              className="absolute left-0 top-0 bottom-0 w-64 bg-white p-6 flex flex-col h-full overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 mb-8 px-2">
                <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white font-extrabold text-xl">
                  C
                </div>
                <div>
                  <h1 className="text-lg font-extrabold text-blue-800">ChapaTuChamba</h1>
                </div>
              </div>
              <nav className="flex-1 space-y-1">
                {userRole === 'student' ? (
                  <>
                    <p className="px-4 text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 mt-2">
                      Principal
                    </p>
                    <SidebarItem screen="home" icon={Home} label="Explorar Empleos" />
                    <SidebarItem screen="reports" icon={BarChart2} label="Reportes de Mercado" />
                    <SidebarItem screen="saved" icon={Bookmark} label="Guardados" />

                    <p className="px-4 text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 mt-6">
                      Cuenta
                    </p>
                    <SidebarItem screen="preferences" icon={Settings} label="Preferencias" />
                    <SidebarItem screen="notifications" icon={Bell} label="Notificaciones" />
                    <SidebarItem screen="profile" icon={User} label="Mi Perfil" />
                  </>
                ) : userRole === 'admin' ? (
                  <SidebarItem screen="admin_dash" icon={Monitor} label="Panel de Administración" />
                ) : userRole === 'recruiter' ? (
                  <SidebarItem
                    screen="recruiter_dash"
                    icon={Briefcase}
                    label="Panel de Reclutador"
                  />
                ) : null}
              </nav>
              <div className="mt-auto pt-4 border-t border-gray-100">
                <button
                  onClick={handleLogout}
                  className="flex items-center w-full px-4 py-3 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                >
                  <LogOut size={18} className="mr-3" />
                  <span className="font-medium">Cerrar Sesión</span>
                </button>
              </div>
            </aside>
          </div>
        )}
      </div>
    </JobProvider>
  );
};

export default App;
