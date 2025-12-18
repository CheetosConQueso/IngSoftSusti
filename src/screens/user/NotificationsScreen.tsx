import React, { useState, useEffect } from 'react';
// Asumiendo que usas react-router-dom para la navegación
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext'; // Usar el hook de autenticación principal de la app
import { jobService } from '@/services/jobService';
import { userService } from '@/services/userService';
import { UserNotification } from '@/types';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import Button from '@/components/ui/Button';

const formatRelativeTime = (date: Date): string => {
  const now = new Date();
  const seconds = Math.round((now.getTime() - date.getTime()) / 1000);
  const minutes = Math.round(seconds / 60);
  const hours = Math.round(minutes / 60);
  const days = Math.round(hours / 24);

  if (seconds < 60) {
    return 'hace un momento';
  } else if (minutes < 60) {
    return `hace ${minutes} minuto${minutes > 1 ? 's' : ''}`;
  } else if (hours < 24) {
    return `hace ${hours} hora${hours > 1 ? 's' : ''}`;
  } else if (days === 1) {
    return 'ayer';
  } else if (days < 7) {
    return `hace ${days} días`;
  } else {
    return date.toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }
};

const NotificationsScreen: React.FC = () => {
  // Asumimos que el hook de autenticación también provee el rol del usuario.
  const { currentUserSession } = useAuth();
  const navigate = useNavigate(); // Hook para la navegación
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Si el usuario es un administrador, redirigirlo fuera de esta pantalla.
    if (currentUserSession?.role === 'admin') {
      console.log('[NotificationsScreen] Rol de administrador detectado, redirigiendo...');
      // Redirige a la página principal del panel de administrador.
      // Puedes cambiar '/admin' por la ruta que corresponda.
      navigate('/admin', { replace: true });
    }
  }, [currentUserSession, navigate]);

  useEffect(() => {
    /**
     * Genera notificaciones simuladas basadas en las preferencias del usuario.
     * Esta es una solución temporal del lado del cliente ya que el listener del backend no devuelve datos.
     */
    const generateMockNotifications = async () => {
      const userId = currentUserSession?.uid;

      // No generar notificaciones para administradores. El hook anterior ya debería haber redirigido.
      if (currentUserSession?.role === 'admin') {
        setLoading(false);
        return;
      }

      if (!userId) {
        console.log('[NotificationsScreen] No hay sesión de usuario. No se mostrarán notificaciones.');
        setNotifications([]);
        setLoading(false);
        return;
      }

      console.log('[NotificationsScreen] Generando notificaciones locales para el usuario:', userId);
      setLoading(true);

      try {
        // 1. Obtener preferencias del usuario desde su perfil.
        const userProfile = await userService.getUserProfile(userId);
        const jobPrefs = userProfile?.jobPreferences;

        if (!jobPrefs || (!jobPrefs.keywords?.length && !jobPrefs.locations?.length)) {
          console.log('[NotificationsScreen] El usuario no tiene preferencias de trabajo. No se pueden generar recomendaciones.');
          setNotifications([]);
          setLoading(false);
          return;
        }

        // 2. Buscar trabajos que coincidan con las preferencias del usuario.
        // FIX: Se usan solo la primera palabra clave y ubicación para evitar un error de consulta compleja en Firestore.
        // El error "A maximum of 1 'ARRAY_CONTAINS' filter is allowed per disjunction" ocurre cuando
        // se intenta crear una consulta OR con múltiples palabras clave (ej: "react" OR "node").
        // Esta simplificación genera una consulta válida para las notificaciones simuladas.
        const primaryKeyword = (jobPrefs.keywords || [])[0] || '';
        const primaryLocation = (jobPrefs.locations || [])[0] || '';
        const searchFilters = {
          keyword: primaryKeyword,
          location: primaryLocation,
        };
        const potentialJobs = await jobService.searchJobs(searchFilters, 10);

        // 3. Convertir los trabajos encontrados en notificaciones simuladas.
        const generatedNotifications: UserNotification[] = potentialJobs.map((job, index) => ({
          id: `mock-${job.id}-${index}`, // ID único para la notificación simulada
          jobId: job.id,
          title: `Nuevo trabajo para ti: ${job.title}`,
          company: job.company,
          createdAt: new Date(Date.now() - index * 3600000), // Fechas escalonadas para un aspecto más realista
          read: false,
          type: 'new_job',
        }));

        console.log(`[NotificationsScreen] Se generaron ${generatedNotifications.length} notificaciones locales.`);
        setNotifications(generatedNotifications);
      } catch (error) {
        console.error('[NotificationsScreen] Error generando notificaciones locales:', error);
        setNotifications([]);
      } finally {
        setLoading(false);
      }
    }

    void generateMockNotifications();
    // No se retorna una función de limpieza porque no hay un listener en tiempo real.
  }, [currentUserSession, navigate]);

  const handleNotificationClick = async (notification: UserNotification) => {
    const isMock = notification.id.startsWith('mock-');

    // Si la notificación es simulada, solo actualizamos el estado local para que se vea como leída.
    if (isMock) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notification.id ? { ...n, read: true } : n))
      );
    }
    // Si es una notificación real, intentamos marcarla como leída en la base de datos.
    else if (currentUserSession?.uid && !notification.read) {
      try {
        // Marcar como leída solo si no lo está ya, para evitar escrituras innecesarias.
        await jobService.markNotificationAsRead(currentUserSession.uid, notification.id);
      } catch (error) {
        console.error('Failed to mark notification as read:', error);
      }
    }

    // Navegar a la página del trabajo. Asume una ruta como /jobs/:jobId
    navigate(`/jobs/${notification.jobId}`);
  };

  const handleMarkAllAsRead = async () => {
    // Actualiza el estado local para que todas las notificaciones (incluidas las simuladas) se marquen como leídas en la UI.
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));

    // Llama al servicio para marcar como leídas las notificaciones que sí existen en la base de datos.
    if (currentUserSession?.uid) {
      try {
        await jobService.markAllNotificationsAsRead(currentUserSession.uid);
      } catch (error) {
        console.error('Failed to mark all notifications as read:', error);
      }
    }
  };

  // Muestra un spinner mientras carga o si el usuario es un admin (justo antes de redirigir).
  if (loading || currentUserSession?.role === 'admin') {
    return <LoadingSpinner />;
  }

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Notificaciones</h1>
        {notifications.some((n) => !n.read) && (
          <Button onClick={handleMarkAllAsRead} variant="secondary">
            Marcar todas como leídas
          </Button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="text-center py-10 bg-white rounded-lg shadow-sm">
          <p className="text-gray-500">No tienes notificaciones.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {notifications.map((notif) => (
            <div
              key={notif.id}
              onClick={() => handleNotificationClick(notif)}
              className={`p-4 rounded-lg shadow-sm cursor-pointer transition-colors ${
                notif.read ? 'bg-white' : 'bg-blue-50 border-l-4 border-blue-500'
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="font-semibold text-gray-800">{notif.title}</p>
                <p className="text-xs text-gray-500">{formatRelativeTime(notif.createdAt)}</p>
              </div>
              <p className="text-sm text-gray-600">en {notif.company}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default NotificationsScreen;