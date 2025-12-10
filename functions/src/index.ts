import { setGlobalOptions } from 'firebase-functions/v2';

// Establece opciones globales para todas las funciones.
// Reducimos la CPU a la mitad y ajustamos la memoria para mantenernos dentro de la cuota del plan gratuito.
setGlobalOptions({ cpu: 0.5, memory: '256MiB' });

import './core/firebase';

// export * from './dev';

export { api } from './api';
export {
  scheduledJobAggregator,
  scheduledJobValidator,
  recommendationEngine,
  searchJobs,
  handleJobValidationRequest,
} from './jobs';
export {
  dailyJobNotifications,
  weeklyJobNotifications,
  weeklyCleanup,
  handleJobNotificationRequest,
} from './notifications/email';
export { grantAdminRoleCallable } from './auth';
export { sendJobNotificationEmail } from './email';
