// old path: functions/src/jobs.ts
// new path: functions/src/index.ts
// Comentario: El archivo ha sido refactorizado para ser el punto de entrada principal.
// Ahora importa y exporta las funciones desde módulos específicos para una mejor organización.

// API Endpoints
import { searchJobs } from './api/search';

// Job-related scheduled functions
import { scheduledJobAggregator } from './jobs/aggregator';
import { scheduledJobValidator, handleJobValidationRequest } from './jobs/validator';

// User-related scheduled functions
import {
  generateJobRecommendations,
  inAppNotificationTrigger,
  emailReportScheduler,
  forceRecommendationProcessingForUser,
} from './users/recommender';

// Export todas las funciones para que Firebase las pueda desplegar
export {
  searchJobs,
  scheduledJobAggregator,
  scheduledJobValidator,
  handleJobValidationRequest,
  generateJobRecommendations,
  inAppNotificationTrigger,
  emailReportScheduler,
  forceRecommendationProcessingForUser,
};
