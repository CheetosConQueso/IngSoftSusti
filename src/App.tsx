import React, { useState, useEffect } from 'react';
import { Role, Screen } from '@/types'; // Import Screen type from types.ts
import { useFirebaseAuth } from '@/firebase/firebase';
import { JobProvider } from '@/context/JobContext';

// Import layout components
import DesktopSidebar from '@/components/navigation/DesktopSidebar';
import MobileBottomNav from '@/components/navigation/MobileBottomNav';
import MobileHeader from '@/components/navigation/MobileHeader';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import ScreenContent from '@/components/layout/ScreenContent';

import LoginScreen from '@/pages/LoginScreen';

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
        else setCurrentScreen('student_home');
      } else {
        // Si no hay sesión, vuelve a la pantalla inicial
        setCurrentScreen('student_home');
      }
    }
  }, [currentUserSession, authLoading]);

  const handleLogin = (role: Role) => {
    // La lógica de login ahora solo llama a la función del hook.
    // La UI reaccionará automáticamente a los cambios en `currentUserSession`.
    (async () => {
      try {
        await userLogin(role);
      } catch (error) {
        console.error('Login failed:', error);
        alert(`Error al iniciar sesión: ${error instanceof Error ? error.message : String(error)}`);
      }
    })();
  };

  const handleLogout = () => userLogout();

  // Function to toggle mobile menu (passed to MobileHeader)
  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  if (authLoading) {
    return <LoadingSpinner />;
  }

  // Si no hay sesión de usuario, se renderiza la pantalla de login.
  if (!currentUserSession) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  // Layout principal para usuarios autenticados
  return (
    <JobProvider>
      <div className="flex h-screen w-screen bg-gray-100 font-sans relative"> {/* Added relative for mobile menu positioning */}
        <DesktopSidebar
          userRole={userRole}
          currentScreen={currentScreen}
          setCurrentScreen={setCurrentScreen}
          handleLogout={handleLogout}
        />

        {/* Mobile menu overlay (conditionally rendered) */}
        {isMobileMenuOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-50 z-40 md:hidden" onClick={() => setIsMobileMenuOpen(false)}></div>
        )}
        {/* Mobile sidebar (conditionally rendered, using DesktopSidebar for content) */}
        <aside className={`fixed inset-y-0 left-0 w-64 bg-white z-50 transform ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'} transition-transform duration-300 ease-in-out md:hidden`}>
          <DesktopSidebar
            userRole={userRole}
            currentScreen={currentScreen}
            setCurrentScreen={setCurrentScreen}
            handleLogout={handleLogout}
            onItemClick={() => setIsMobileMenuOpen(false)} // Close menu on item click
          />
        </aside>

        <main className="flex-1 flex flex-col overflow-hidden">
          <MobileHeader onMenuToggle={toggleMobileMenu} />
          <div className="flex-1 overflow-y-auto p-4 md:p-8">
            <ScreenContent
              currentScreen={currentScreen}
              currentUserSession={currentUserSession!} // currentUserSession is guaranteed to be non-null here
              handleLogout={handleLogout}
            />
          </div>
        </main>

        <MobileBottomNav
          userRole={userRole}
          currentScreen={currentScreen}
          setCurrentScreen={setCurrentScreen}
        />
      </div>
    </JobProvider>
  );
};

export default App;
