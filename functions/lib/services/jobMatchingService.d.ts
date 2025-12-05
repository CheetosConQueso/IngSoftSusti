/**
 * Servicio para hacer matching entre empleos y preferencias de usuario
 * Calcula puntajes de relevancia basados en múltiples factores
 */
import { CleanJob, MatchedJob, UserPreferencesDoc } from '../utils/types';
export declare class JobMatchingService {
    /**
     * Calcula el puntaje de matching entre un empleo y las preferencias del usuario
     * Retorna un número entre 0 y 100
     */
    static calculateMatchScore(job: CleanJob, preferences: UserPreferencesDoc): {
        score: number;
        reasons: string[];
    };
    /**
     * Crea un MatchedJob a partir de un CleanJob
     */
    static createMatchedJob(job: CleanJob, userId: string, matchScore: number, matchReasons: string[]): MatchedJob;
    /**
     * Filtra empleos por score mínimo
     */
    static filterByMinScore(matchedJobs: MatchedJob[], minScore?: number): MatchedJob[];
    /**
     * Ordena empleos por score descendente
     */
    static sortByScore(matchedJobs: MatchedJob[]): MatchedJob[];
    /**
     * Verifica si la ubicación del empleo coincide con preferencias
     */
    private static matchesLocation;
    /**
     * Cuenta coincidencias de palabras clave
     */
    private static matchKeywords;
    /**
     * Cuenta coincidencias de habilidades
     */
    private static matchSkills;
    /**
     * Verifica si el nivel de experiencia del empleo coincide con las preferencias
     */
    private static matchesExperience;
}
