import { Timestamp } from 'firebase-admin/firestore';

/**
 * =================================================================================
 * TIPOS DE DATOS COMPARTIDOS (SINCRONIZADOS CON EL FRONTEND)
 * Fuente de verdad: `proyecto/src/types/`
 * =================================================================================
 */

export type Role = 'user' | 'admin';

/**
 * Representa las preferencias de búsqueda de empleo de un usuario.
 */
export interface JobSearchPreferences {
  keywords: string[];
  locations: string[];
  minSalary: number;
  experience?: 'Sin experiencia' | 'Junior' | 'Senior' | 'Lead';
}

/**
 * Preferencias de notificación del usuario.
 */
export type NotificationFrequency = 'none' | 'daily' | 'weekly';
export type NotificationFormat = 'summary' | 'full';

export interface NotificationPreferences {
  inApp: boolean;
  email: boolean;
  frequency: NotificationFrequency;
  format: NotificationFormat;
  maxJobs: number;
}

/**
 * Perfil completo del usuario en Firestore.
 */
export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  role: Role;
  photoURL?: string;
  jobPreferences?: JobSearchPreferences;
  notificationPreferences?: NotificationPreferences;
}

/**
 * Oferta de trabajo normalizada en Firestore.
 */
export interface JobListing {
  id: string; // ID único determinista (ej. hash de la URL)
  sourceId?: string; // ID del trabajo en la fuente original, para resolver el error en aggregator.ts
  title: string;
  company: string;
  location: string;
  description: string;
  jobUrl: string;
  source: string; // 'JSearch', 'Cloud Talent Solution', etc.
  postedAt: Timestamp;
  lastValidatedAt?: Timestamp;
  skills?: string[];
  employmentType?: string;
  status: 'active' | 'inactive' | 'expired';
  salary?: {
    min?: number;
    max?: number;
    currency: string;
  };
  _searchKeywords?: string[]; // Campo interno para búsquedas, no se muestra en la UI
}

/**
 * =================================================================================
 * JOB PROCESSING PIPELINE TYPES
 * Estos tipos son utilizados por el backend para agregar y validar trabajos.
 * Se reintroducen para corregir errores de compilación en los servicios de jobs.
 * =================================================================================
 */

export interface RawJob {
  id: string; // ID interno
  sourceId: string; // ID de la fuente
  externalId: string; // ID en la API externa
  rawData: Record<string, unknown>;
  fetchedAt: Timestamp; // Momento de la captura

  // Propiedades que se extraen de rawData durante la validación
  title?: string;
  company?: string;
  location?: string;
  description?: string;
  jobUrl?: string;
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  skills?: string[];
  requirements?: string[];
  employmentType?: 'full-time' | 'part-time' | 'contract' | 'temporary' | 'internship';
  postedDate?: Date | Timestamp;
  expiryDate?: Date | Timestamp;
  createdAt?: Date | Timestamp; // Propiedad que parece usarse en firestoreService
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

// CleanJob es un RawJob que ha pasado la validación y ha sido normalizado a la estructura de JobListing
export interface CleanJob extends JobListing, ValidationResult {
  validatedAt: Timestamp; // Momento de la validación
  validationNotes?: string;
  website?: string;

  // Propiedades heredadas de RawJob que se usan en los servicios
  fetchedAt?: Timestamp;
  createdAt?: Timestamp;
  postedDate?: Date | Timestamp; // Para compatibilidad con código antiguo
  expiryDate?: Date | Timestamp;
  salaryMin?: number; // Para compatibilidad con código antiguo
  salaryMax?: number; // Para compatibilidad con código antiguo

  // Propiedades añadidas durante la validación
  isExpired?: boolean;
  isWebsiteAvailable?: boolean;
  websiteCheckDate?: Date | Timestamp;
}

// MatchedJob es un CleanJob que ha sido asociado a un usuario
export interface MatchedJob extends CleanJob {
  userId: string;
  matchScore: number;
  matchReasons?: string[]; // Añadido para resolver error en jobMatchingService
}

// UserPreferencesDoc parece una versión antigua de las preferencias.
// La mantendremos para compatibilidad con el código que aún la usa.
export interface UserPreferencesDoc {
  userId: string;
  keywords: string[];
  locations: string[];
  minSalary: number;
  // Propiedades que se usan en jobMatchingService
  jobTypes?: string[];
  skills?: string[];
  experience?: string;
  maxSalary?: number;
  updatedAt?: Date | Timestamp;
  createdAt?: Date | Timestamp;
}

export interface JobRecommendation {
  // id is the documentId
  userId: string;
  jobId: string;
  jobTitle: string;
  createdAt: Timestamp;
  status: {
    inAppNotified: boolean;
    emailNotified: boolean;
  };
}

export interface SyncStatus {
  id: string;
  sourceId: string;
  status: 'success' | 'failed';
  lastSyncTime: Timestamp;
  nextSyncTime?: Date | Timestamp; // Añadido para resolver error en firestoreService
  sourceName?: string; // Añadido para resolver error en firestoreService
}
