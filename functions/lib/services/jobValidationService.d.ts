/**
 * Servicio para validar y filtrar empleos
 * Verifica expiración, disponibilidad del sitio web, etc.
 */
import { RawJob, CleanJob, ValidationResult } from '../utils/types';
export declare class JobValidationService {
    /**
     * Valida un trabajo crudo
     */
    static validateRawJob(job: RawJob): ValidationResult;
    /**
     * Verifica si un trabajo ha expirado
     */
    static isJobExpired(job: RawJob): boolean;
    /**
     * Verifica si el sitio web del trabajo es accesible
     */
    static checkWebsiteAvailability(jobUrl: string): Promise<boolean>;
    /**
     * Verifica si la URL es válida
     */
    private static isValidUrl;
    /**
     * Limpia un trabajo (convierto RawJob a CleanJob)
     */
    static cleanJob(rawJob: RawJob): Promise<CleanJob>;
    /**
     * Limpia múltiples trabajos
     */
    static cleanJobs(rawJobs: RawJob[]): Promise<CleanJob[]>;
    /**
     * Filtra solo los trabajos válidos
     */
    static filterValidJobs(cleanJobs: CleanJob[]): CleanJob[];
}
