import './core/firebase';
import { onInit } from 'firebase-functions/v2/core';
import initializeClients from './core/clients';

onInit(initializeClients);

// export * from './dev';

export { api } from './api';
export {
  scheduledJobAggregator,
  scheduledJobValidator,
  recommendationEngine,
  probarConexionCTS,
  handleJobValidationRequest,
} from './jobs';
export {
  dailyJobNotifications,
  weeklyJobNotifications,
  weeklyCleanup,
  handleJobNotificationRequest,
} from './notifications/email';

export { grantAdminRoleCallable } from './auth';
