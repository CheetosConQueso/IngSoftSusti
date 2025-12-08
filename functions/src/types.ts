import * as admin from 'firebase-admin';

/**
 * Representa una oferta de trabajo en la base de datos de Firestore.
 */
export interface JobListing {
  id: string;
  title: string;
  company: string;
  location: string;
  salary?: { min: number; max: number; currency: string };
  description?: string;
  jobUrl: string;
  source: string;
  postedAt: admin.firestore.Timestamp;
  lastValidatedAt?: admin.firestore.Timestamp;
  employmentType?: string;
  skills?: string[];
  sourceId?: string;
  status?: 'active' | 'archived' | 'expired'; // Estado para la administración
}

/**
 * Representa las preferencias de búsqueda de empleo de un usuario.
 */
export interface UserPreferences {
  keywords: string[];
  minSalary: number;
  locations: string[];
  jobTypes?: string[];
  notificationFrequency?: 'daily' | 'weekly' | 'none'; // Preferencia de notificación
}
