/**
 * Servicio para Google Cloud Talent Solution API
 * Busca empleos desde la API oficial de Google
 */
import { RawJob } from '../utils/types';
interface TalentSolutionSearchParams {
    query?: string;
    location?: string;
    pageSize?: number;
    language?: string;
}
export declare class TalentSolutionService {
    private client;
    private projectId;
    constructor(projectId?: string);
    /**
     * Busca empleos en Google Cloud Talent Solution
     */
    searchJobs(params: TalentSolutionSearchParams): Promise<RawJob[]>;
    /**
     * Formatea los resultados de Google Cloud Talent Solution
     */
    private formatTalentSolutionResults;
    /**
     * Extrae la ubicación principal del trabajo
     */
    private extractLocation;
    /**
     * Mapea tipos de empleo de Google a nuestro estándar
     */
    private mapEmploymentType;
    /**
     * Obtiene detalles completos de un trabajo específico
     */
    getJobDetails(jobName: string): Promise<any>;
    /**
     * Lista todos los empleos activos
     */
    listAllJobs(pageSize?: number): Promise<RawJob[]>;
}
export declare function getTalentSolutionService(): TalentSolutionService;
export {};
