"use strict";
/**
 * Servicio para Google Cloud Talent Solution API
 * Busca empleos desde la API oficial de Google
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
exports.TalentSolutionService = void 0;
exports.getTalentSolutionService = getTalentSolutionService;
const talent_1 = require("@google-cloud/talent");
const functions = __importStar(require("firebase-functions"));
const TALENT_SOLUTION_PROJECT_ID = 'chapatuchamba-cdd3a'; // Tu project ID
class TalentSolutionService {
    client;
    projectId;
    constructor(projectId = TALENT_SOLUTION_PROJECT_ID) {
        this.projectId = projectId;
        // El cliente automáticamente usa las credenciales de Firebase
        this.client = new talent_1.JobServiceClient();
    }
    /**
     * Busca empleos en Google Cloud Talent Solution
     */
    async searchJobs(params) {
        try {
            const parent = `projects/${this.projectId}`;
            // Construye el filtro de búsqueda
            const filters = [];
            if (params.location) {
                filters.push({
                    locations: {
                        values: [params.location],
                    },
                });
            }
            if (params.query) {
                filters.push({
                    query: params.query,
                });
            }
            // Realiza la búsqueda
            const request = {
                parent,
                searchMode: 'JOB_SEARCH',
                requestMetadata: {
                    userAgent: 'chapatuchamba/1.0',
                    locale: params.language || 'es',
                },
                jobQuery: {
                    query: params.query || '',
                    locationFilters: params.location ? [{
                            address: params.location,
                            distanceInMiles: 50,
                        }] : [],
                },
                pageSize: params.pageSize || 50,
            };
            const response = await this.client.searchJobs(request);
            if (!response[0] || !response[0].matchingJobs) {
                return [];
            }
            return this.formatTalentSolutionResults(response[0].matchingJobs);
        }
        catch (error) {
            functions.logger.error('[TALENT_SOLUTION] Error searching jobs:', error);
            throw error;
        }
    }
    /**
     * Formatea los resultados de Google Cloud Talent Solution
     */
    formatTalentSolutionResults(jobs) {
        return jobs.map((job) => ({
            id: `talent-${job.job?.name?.split('/')?.pop() || Date.now()}`,
            sourceId: 'google-talent-solution',
            externalId: job.job?.name || '',
            title: job.job?.title || 'Sin título',
            company: job.job?.companyName || 'Empresa no especificada',
            location: this.extractLocation(job.job?.locations) || 'No especificada',
            description: job.job?.description?.substring(0, 2000),
            salaryMin: job.job?.compensation?.entries?.[0]?.amount?.currencyCode ?
                parseInt(job.job.compensation.entries[0].amount.amount) : undefined,
            salaryMax: job.job?.compensation?.entries?.[0]?.maxAmount ?
                parseInt(job.job.compensation.entries[0].maxAmount) : undefined,
            salaryCurrency: job.job?.compensation?.entries?.[0]?.amount?.currencyCode || 'USD',
            employmentType: this.mapEmploymentType(job.job?.employmentTypes?.[0]),
            skills: job.job?.skillTypes?.map((s) => s.name) || [],
            requirements: job.job?.qualifications || [],
            jobUrl: job.job?.jobLink || job.job?.url || '',
            postedDate: job.job?.postingPublishTime ? new Date(job.job.postingPublishTime) : new Date(),
            expiryDate: job.job?.postingExpireTime ? new Date(job.job.postingExpireTime) : undefined,
            rawData: job,
            fetchedAt: new Date(),
            createdAt: new Date(),
        }));
    }
    /**
     * Extrae la ubicación principal del trabajo
     */
    extractLocation(locations) {
        if (!locations || locations.length === 0)
            return undefined;
        return locations[0]?.displayName || locations[0] || undefined;
    }
    /**
     * Mapea tipos de empleo de Google a nuestro estándar
     */
    mapEmploymentType(type) {
        const mapping = {
            'FULL_TIME': 'full-time',
            'PART_TIME': 'part-time',
            'CONTRACT': 'contract',
            'TEMPORARY': 'temporary',
            'INTERN': 'internship',
        };
        return mapping[type?.toUpperCase()] || undefined;
    }
    /**
     * Obtiene detalles completos de un trabajo específico
     */
    async getJobDetails(jobName) {
        try {
            const request = {
                name: jobName,
            };
            const response = await this.client.getJob(request);
            return response[0];
        }
        catch (error) {
            functions.logger.error('[TALENT_SOLUTION] Error getting job details:', error);
            throw error;
        }
    }
    /**
     * Lista todos los empleos activos
     */
    async listAllJobs(pageSize = 100) {
        try {
            const parent = `projects/${this.projectId}`;
            const request = {
                parent,
                pageSize,
            };
            const response = await this.client.listJobs(request);
            if (!response[0] || !Array.isArray(response[0])) {
                return [];
            }
            return this.formatTalentSolutionResults(response[0]);
        }
        catch (error) {
            functions.logger.error('[TALENT_SOLUTION] Error listing jobs:', error);
            throw error;
        }
    }
}
exports.TalentSolutionService = TalentSolutionService;
// Instancia singleton
let talentSolutionService = null;
function getTalentSolutionService() {
    if (!talentSolutionService) {
        talentSolutionService = new TalentSolutionService();
    }
    return talentSolutionService;
}
//# sourceMappingURL=talentSolutionService.js.map