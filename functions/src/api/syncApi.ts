/**
 * APIs HTTP para sincronización de empleos
 * Disponibles en: https://us-central1-chapatuchamba-cdd3a.cloudfunctions.net/syncJobsFromTalentSolution
 */

import * as functions from 'firebase-functions';
import { getTalentSolutionService } from '../services/talentSolutionService';
import { JobValidationService } from '../services/jobValidationService';
import { saveRawJobs, saveCleanJobs } from '../services/firestoreService';

/**
 * Sincroniza empleos desde Google Cloud Talent Solution
 * POST /syncJobsFromTalentSolution
 */
export const syncJobsFromTalentSolution = functions.https.onRequest(async (req, res) => {
  try {
    // Valida que sea una solicitud POST
    if (req.method !== 'POST' && req.method !== 'GET') {
      res.status(405).json({ error: 'Method not allowed. Use POST or GET.' });
      return;
    }

    // Obtiene parámetros
    // Se usa una aserción de tipo para evitar 'any' implícito de req.body.
    const { query, location, pageSize } = (req.body || req.query) as {
      query?: string;
      location?: string;
      pageSize?: string;
    };

    functions.logger.info('[SYNC] Starting Talent Solution sync', {
      query,
      location,
    });

    // Obtiene el servicio
    const talentService = getTalentSolutionService();

    // Busca empleos
    const rawJobs = await talentService.searchJobs({
      query: query || 'technology',
      location: location || 'USA',
      pageSize: pageSize ? parseInt(pageSize) : 50,
    });

    functions.logger.info(`[SYNC] Found ${rawJobs.length} raw jobs`);

    // Guarda empleos crudos
    const rawJobIds = await saveRawJobs(rawJobs);
    functions.logger.info(`[SYNC] Saved ${rawJobIds.length} raw jobs to Firestore`);

    // Limpia y valida empleos
    const cleanJobs = await JobValidationService.cleanJobs(rawJobs);
    const validJobs = JobValidationService.filterValidJobs(cleanJobs);

    functions.logger.info(
      `[SYNC] Validated ${validJobs.length} jobs (from ${cleanJobs.length} clean jobs)`
    );

    // Guarda empleos limpios
    const cleanJobIds = await saveCleanJobs(validJobs);
    functions.logger.info(`[SYNC] Saved ${cleanJobIds.length} clean jobs to Firestore`);

    res.status(200).json({
      success: true,
      message: 'Sync completed successfully',
      stats: {
        rawJobsFound: rawJobs.length,
        rawJobsSaved: rawJobIds.length,
        cleanJobsValidated: validJobs.length,
        cleanJobsSaved: cleanJobIds.length,
      },
    });
  } catch (error: unknown) {
    functions.logger.error('[SYNC] Error during sync:', error);
    const message = error instanceof Error ? error.message : 'Ocurrió un error desconocido.';
    res.status(500).json({
      error: 'Sync failed',
      details: message,
    });
  }
});

/**
 * Obtiene el estado de sincronización
 * GET /getSyncStatus
 */
export const getSyncStatus = functions.https.onRequest(async (req, res) => {
  try {
    if (req.method !== 'GET') {
      res.status(405).json({ error: 'Method not allowed. Use GET.' });
      return;
    }

    functions.logger.info('[SYNC] Retrieving sync status');

    // Aquí podrías obtener el estado del último sync desde Firestore
    // Por ahora retornamos un status genérico
    res.status(200).json({
      status: 'operational',
      lastSync: new Date(),
      message: 'Sync service is running',
    });
  } catch (error: unknown) {
    functions.logger.error('[SYNC] Error getting status:', error);
    const message = error instanceof Error ? error.message : 'Ocurrió un error desconocido.';
    res.status(500).json({
      error: 'Failed to get status',
      details: message,
    });
  }
});
