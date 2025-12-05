"use strict";
/**
 * APIs HTTP para sincronización de empleos
 * Disponibles en: https://us-central1-chapatuchamba-cdd3a.cloudfunctions.net/syncJobsFromTalentSolution
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSyncStatus = exports.syncJobsFromTalentSolution = void 0;
const functions = __importStar(require("firebase-functions"));
const talentSolutionService_1 = require("../services/talentSolutionService");
const jobValidationService_1 = require("../services/jobValidationService");
const firestoreService_1 = require("../services/firestoreService");
/**
 * Sincroniza empleos desde Google Cloud Talent Solution
 * POST /syncJobsFromTalentSolution
 */
exports.syncJobsFromTalentSolution = functions.https.onRequest(async (req, res) => {
    try {
        // Valida que sea una solicitud POST
        if (req.method !== 'POST' && req.method !== 'GET') {
            res
                .status(405)
                .json({ error: 'Method not allowed. Use POST or GET.' });
            return;
        }
        // Obtiene parámetros
        const { query, location, pageSize } = req.body || req.query;
        functions.logger.info('[SYNC] Starting Talent Solution sync', {
            query,
            location,
        });
        // Obtiene el servicio
        const talentService = (0, talentSolutionService_1.getTalentSolutionService)();
        // Busca empleos
        const rawJobs = await talentService.searchJobs({
            query: query || 'technology',
            location: location || 'USA',
            pageSize: pageSize ? parseInt(pageSize) : 50,
        });
        functions.logger.info(`[SYNC] Found ${rawJobs.length} raw jobs`);
        // Guarda empleos crudos
        const rawJobIds = await (0, firestoreService_1.saveRawJobs)(rawJobs);
        functions.logger.info(`[SYNC] Saved ${rawJobIds.length} raw jobs to Firestore`);
        // Limpia y valida empleos
        const cleanJobs = await jobValidationService_1.JobValidationService.cleanJobs(rawJobs);
        const validJobs = jobValidationService_1.JobValidationService.filterValidJobs(cleanJobs);
        functions.logger.info(`[SYNC] Validated ${validJobs.length} jobs (from ${cleanJobs.length} clean jobs)`);
        // Guarda empleos limpios
        const cleanJobIds = await (0, firestoreService_1.saveCleanJobs)(validJobs);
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
    }
    catch (error) {
        functions.logger.error('[SYNC] Error during sync:', error);
        res.status(500).json({
            error: 'Sync failed',
            details: error.message,
        });
    }
});
/**
 * Obtiene el estado de sincronización
 * GET /getSyncStatus
 */
exports.getSyncStatus = functions.https.onRequest(async (req, res) => {
    try {
        if (req.method !== 'GET') {
            res
                .status(405)
                .json({ error: 'Method not allowed. Use GET.' });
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
    }
    catch (error) {
        functions.logger.error('[SYNC] Error getting status:', error);
        res.status(500).json({
            error: 'Failed to get status',
            details: error.message,
        });
    }
});
//# sourceMappingURL=syncApi.js.map