import * as admin from 'firebase-admin';

// Inicializa el SDK de Admin una sola vez al principio.
admin.initializeApp();

/**
 * Este archivo es el punto de entrada principal para todas tus Cloud Functions.
 * Todas las funciones que se deseen desplegar deben ser exportadas desde aquí.
 */

// --- API Principal (Express App) ---
// Contiene todos los endpoints como /searchJobs, /saveJob, /admin/*, etc.
import { api } from './api';

// --- Funciones Programadas de Trabajos (Jobs) ---
import { scheduledJobAggregator } from './jobs/aggregator';
import { scheduledJobValidator, handleJobValidationRequest } from './jobs/validator';

// --- Funciones Programadas de Usuario y Recomendaciones ---
import {
  generateJobRecommendations,
  inAppNotificationTrigger,
  emailReportScheduler,
  forceRecommendationProcessingForUser,
  regenerateRecommendationsForUser,
} from './users/recommender';

export {
  api, // Exporta la API principal en lugar de la función de búsqueda redundante
  scheduledJobAggregator,
  scheduledJobValidator,
  handleJobValidationRequest,
  generateJobRecommendations,
  inAppNotificationTrigger,
  emailReportScheduler,
  forceRecommendationProcessingForUser,
  regenerateRecommendationsForUser,
};
