/**
 * APIs HTTP para sincronización de empleos
 * Disponibles en: https://us-central1-chapatuchamba-cdd3a.cloudfunctions.net/syncJobsFromTalentSolution
 */
import * as functions from 'firebase-functions';
/**
 * Sincroniza empleos desde Google Cloud Talent Solution
 * POST /syncJobsFromTalentSolution
 */
export declare const syncJobsFromTalentSolution: functions.HttpsFunction;
/**
 * Obtiene el estado de sincronización
 * GET /getSyncStatus
 */
export declare const getSyncStatus: functions.HttpsFunction;
