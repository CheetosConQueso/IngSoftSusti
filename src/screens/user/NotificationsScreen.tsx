import React, { useState, useEffect } from 'react';
// Asumiendo que usas react-router-dom para la navegación
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext'; // Usar el hook de autenticación principal de la app
import { jobService } from '@/services/jobService';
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
    if (currentUserSession?.uid && currentUserSession.role !== 'admin') {
      setLoading(true);
      console.log('[NotificationsScreen] Suscribiéndose a notificaciones reales para el usuario:', currentUserSession.uid);

      // Llama a la nueva función en jobService para escuchar notificaciones en tiempo real.
      const unsubscribe = jobService.listenToUserNotifications(currentUserSession.uid, (realNotifications) => {
        console.log(`[NotificationsScreen] Recibidas ${realNotifications.length} notificaciones.`);
        setNotifications(realNotifications);
        setLoading(false);
      });

      // La función de limpieza de useEffect se encarga de cancelar la suscripción
      // cuando el componente se desmonta, para evitar fugas de memoria.
      return () => {
        console.log('[NotificationsScreen] Dándose de baja de las notificaciones.');
        unsubscribe();
      };
    }
    // Si no hay usuario o es admin, no hacer nada.
    setLoading(false);
  }, [currentUserSession, navigate]);

  const handleNotificationClick = async (notification: UserNotification) => {
    // Ya no hay notificaciones simuladas, todas son reales.
    if (currentUserSession?.uid && !notification.read) {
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
    // Llama al servicio para marcar todas las notificaciones como leídas en el backend.
    // El listener onSnapshot se encargará de actualizar la UI automáticamente.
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