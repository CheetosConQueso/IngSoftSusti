/**
 * Servicio para almacenar y recuperar datos de Firestore
 */
import {
  RawJob,
  CleanJob,
  MatchedJob,
  UserPreferencesDoc,
  EmailNotificationLog,
  SyncStatus,
} from '../utils/types';
/**
 * Guarda empleos crudos en Firestore
 */
export declare function saveRawJobs(jobs: RawJob[]): Promise<string[]>;
/**
 * Guarda empleos limpios en Firestore
 */
export declare function saveCleanJobs(jobs: CleanJob[]): Promise<string[]>;
/**
 * Guarda empleos personalizados para un usuario
 */
export declare function saveMatchedJobs(userId: string, jobs: MatchedJob[]): Promise<string[]>;
/**
 * Obtiene empleos limpios válidos
 */
export declare function getValidCleanJobs(pageSize?: number): Promise<CleanJob[]>;
/**
 * Obtiene empleos personalizados para un usuario
 */
export declare function getMatchedJobsForUser(
  userId: string,
  pageSize?: number
): Promise<MatchedJob[]>;
/**
 * Guarda preferencias de usuario
 */
export declare function saveUserPreferences(preferences: UserPreferencesDoc): Promise<void>;
/**
 * Obtiene preferencias de usuario
 */
export declare function getUserPreferences(userId: string): Promise<UserPreferencesDoc | null>;
/**
 * Guarda un registro de notificación enviada
 */
export declare function saveEmailNotificationLog(log: EmailNotificationLog): Promise<string>;
/**
 * Obtiene el estado de sincronización
 */
export declare function getSyncStatus(sourceId: string): Promise<SyncStatus | null>;
/**
 * Actualiza el estado de sincronización
 */
export declare function updateSyncStatus(status: SyncStatus): Promise<void>;
