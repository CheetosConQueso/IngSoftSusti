import { Timestamp } from 'firebase-admin/firestore';

/**
 * Tipos para el sistema de procesamiento de empleos
 */

export interface RawJobSource {
  id: string;
  name: string; // "Google Cloud Talent Solution", "LinkedIn", etc.
  type: 'talent_solution' | 'linkedin' | 'indeed' | 'jsearch' | 'other';
  endpoint: string;
  credentials?: {
    apiKey?: string;
    projectId?: string;
  };
  isActive: boolean;
  syncInterval: number; // en minutos
  lastSync?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface RawJob {
  id: string;
  sourceId: string; // ID de la fuente
  externalId: string; // ID del trabajo en la fuente externa
  title: string;
  company: string;
  location: string;
  description?: string;
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  employmentType?: 'full-time' | 'part-time' | 'contract' | 'temporary' | 'internship';
  skills?: string[];
  requirements?: string[];
  jobUrl?: string;
  postedDate?: Date;
  expiryDate?: Date;
  rawData: Record<string, unknown>; // Datos originales de la fuente
  fetchedAt: Date;
  createdAt: Date;
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface CleanJob extends Omit<RawJob, 'rawData'> {
  isValid: boolean;
  validatedAt: Date;
  validationNotes?: string;
  isExpired: boolean;
  isWebsiteAvailable: boolean;
  website?: string;
  websiteCheckDate?: Date;
}

export interface MatchedJob extends CleanJob {
  userId: string;
  matchScore: number; // 0-100
  matchReasons: string[];
  createdAt: Date;
}

export interface UserPreferencesDoc {
  userId: string;
  keywords: string[];
  locations: string[];
  jobTypes: string[];
  minSalary: number;
  maxSalary?: number;
  skills: string[];
  experience?: 'Sin experiencia' | 'Junior' | 'Mid' | 'Senior';
  emailFrequency: 'daily' | 'weekly' | 'monthly' | 'never';
  notificationEnabled: boolean;
  notificationEmail: string;
  notificationFormat: 'summary' | 'detailed';
  maxNotifications: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface EmailNotificationLog {
  id?: string;
  userId: string;
  userEmail: string;
  jobIds: string[]; // IDs de los empleos enviados
  jobCount: number;
  subject: string;
  sentAt: Date;
  status: 'sent' | 'failed' | 'pending';
  resendMessageId?: string;
  error?: string;
}

export interface SyncStatus {
  id: string;
  sourceId: string;
  sourceName: string;
  lastSyncTime: Date;
  status: 'success' | 'failed' | 'pending';
  jobsFound: number;
  jobsProcessed: number;
  error?: string;
  nextSyncTime: Date;
}

/**
 * Representa una oferta de trabajo normalizada como se almacena en nuestra base de datos de Firestore.
 * Esta es la estructura principal que utiliza la aplicación.
 */
export interface JobListing {
  id: string; // ID único determinista (ej. hash de la URL)
  sourceId: string; // ID del trabajo en la fuente original
  title: string;
  company: string;
  location: string;
  description: string;
  jobUrl: string;
  source: string; // 'JSearch', 'Cloud Talent Solution', etc.
  postedAt: Timestamp;
  lastValidatedAt: Timestamp;
  skills: string[];
  employmentType: string;
  status: 'active' | 'inactive' | 'expired';
  salary?: {
    min?: number;
    max?: number;
    currency: string;
  };
  _searchKeywords: string[]; // Campo interno para búsquedas, no se muestra en la UI
}
