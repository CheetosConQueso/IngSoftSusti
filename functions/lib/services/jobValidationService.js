"use strict";
/**
 * Servicio para validar y filtrar empleos
 * Verifica expiración, disponibilidad del sitio web, etc.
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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.JobValidationService = void 0;
const functions = __importStar(require("firebase-functions"));
const axios_1 = __importDefault(require("axios"));
class JobValidationService {
    /**
     * Valida un trabajo crudo
     */
    static validateRawJob(job) {
        const errors = [];
        const warnings = [];
        // Validaciones requeridas
        if (!job.title || job.title.trim().length === 0) {
            errors.push('El título del trabajo es requerido');
        }
        if (!job.company || job.company.trim().length === 0) {
            errors.push('El nombre de la empresa es requerido');
        }
        if (!job.location || job.location.trim().length === 0) {
            errors.push('La ubicación es requerida');
        }
        // Validaciones de contenido
        if (!job.description || job.description.trim().length < 50) {
            warnings.push('La descripción del trabajo es muy corta');
        }
        // Validación de URL
        if (job.jobUrl && !this.isValidUrl(job.jobUrl)) {
            warnings.push('La URL del trabajo no parece válida');
        }
        // Validación de salario
        if (job.salaryMin && job.salaryMax && job.salaryMin > job.salaryMax) {
            warnings.push('El salario mínimo es mayor que el máximo');
        }
        return {
            isValid: errors.length === 0,
            errors,
            warnings,
        };
    }
    /**
     * Verifica si un trabajo ha expirado
     */
    static isJobExpired(job) {
        if (!job.expiryDate)
            return false;
        return new Date(job.expiryDate) < new Date();
    }
    /**
     * Verifica si el sitio web del trabajo es accesible
     */
    static async checkWebsiteAvailability(jobUrl) {
        try {
            if (!jobUrl || !this.isValidUrl(jobUrl)) {
                return false;
            }
            const response = await axios_1.default.head(jobUrl, {
                timeout: 5000,
                maxRedirects: 5,
            });
            // Status 200-299 son válidos
            return response.status >= 200 && response.status < 300;
        }
        catch (error) {
            functions.logger.warn(`[JOB_VALIDATION] Website check failed for ${jobUrl}:`, error);
            return false;
        }
    }
    /**
     * Verifica si la URL es válida
     */
    static isValidUrl(url) {
        try {
            new URL(url);
            return true;
        }
        catch {
            return false;
        }
    }
    /**
     * Limpia un trabajo (convierto RawJob a CleanJob)
     */
    static async cleanJob(rawJob) {
        const validation = this.validateRawJob(rawJob);
        const isExpired = this.isJobExpired(rawJob);
        // Verifica disponibilidad del sitio web (con timeout)
        let isWebsiteAvailable = false;
        let websiteCheckDate;
        if (rawJob.jobUrl && !isExpired) {
            try {
                isWebsiteAvailable = await Promise.race([
                    this.checkWebsiteAvailability(rawJob.jobUrl),
                    new Promise((resolve) => setTimeout(() => resolve(false), 3000)),
                ]);
                websiteCheckDate = new Date();
            }
            catch (error) {
                functions.logger.warn('[JOB_VALIDATION] Website check error:', error);
                isWebsiteAvailable = false;
            }
        }
        return {
            ...rawJob,
            isValid: validation.isValid && !isExpired && isWebsiteAvailable,
            validatedAt: new Date(),
            validationNotes: [
                ...validation.errors,
                ...validation.warnings,
                isExpired ? 'Job has expired' : null,
                !isWebsiteAvailable && rawJob.jobUrl ? 'Website not available' : null,
            ]
                .filter(Boolean)
                .join(' | '),
            isExpired,
            isWebsiteAvailable,
            website: rawJob.jobUrl,
            websiteCheckDate,
        };
    }
    /**
     * Limpia múltiples trabajos
     */
    static async cleanJobs(rawJobs) {
        return Promise.all(rawJobs.map((job) => this.cleanJob(job)));
    }
    /**
     * Filtra solo los trabajos válidos
     */
    static filterValidJobs(cleanJobs) {
        return cleanJobs.filter((job) => job.isValid && !job.isExpired && job.isWebsiteAvailable);
    }
}
exports.JobValidationService = JobValidationService;
//# sourceMappingURL=jobValidationService.js.map