// old path: src/services/user.ts
// new path: src/types/user.ts
// Comentario: Tipos para perfiles de usuario y preferencias.
import { Role } from './auth';

import { Timestamp } from 'firebase/firestore';

export interface UserPreferences {
  userId: string;
  keywords: string[];
  locations: string[];
  jobTypes: string[];
  minSalary: number;
  maxSalary?: number;
  emailFrequency: 'daily' | 'weekly' | 'monthly' | 'never';
  enableNotifications: boolean;
  updatedAt: Timestamp;
  sectorGeneral?: string;
  experience?: 'Sin experiencia' | 'Junior' | 'Mid' | 'Senior';
  modality?: 'Remoto' | 'Presencial' | 'Híbrido';
}

export interface AdminProfile {
  uid: string;
  // Puedes añadir campos específicos para el perfil de administrador aquí
}

export interface UserProfile {
  uid: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  headline?: string;
  skills?: string[];
  education?: string[];
  cvUrl?: string | null;
  phone?: string;
  location?: string;
  age?: number;
  email?: string;
  profileComplete?: boolean;
  role?: Role;
}
