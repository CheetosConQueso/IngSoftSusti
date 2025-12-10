// --- Tipos de Autenticación y Usuario ---
export type Role = 'student' | 'admin' | 'recruiter' | null;

export type Screen = // Se ha simplificado: 'home' se gestiona implícitamente por 'student_home' o la pantalla de login
  | 'reports'
  | 'student_home'
  | 'notifications'
  | 'saved'
  | 'profile'
  | 'preferences'
  | 'admin_dash'
  | 'recruiter_dash';

export interface UserSession {
  uid: string;
  email: string;
  role: Role;
}

export interface JobOffer {
  id: string;
  title: string;
  company: string;
  companyName?: string;
  location: string;
  salary?: { min: number; max: number; currency: string };
  salaryMin?: number;
  salaryMax?: number;
  description?: string;
  contractType?:
    | 'Full-time'
    | 'Part-time'
    | 'Contract'
    | 'Temporary'
    | 'Internship'
    | 'full-time'
    | 'part-time';
  postedBy?: string;
  postedAt?: string;
  postedDate?: Date;
  keywords?: string[];
  skills?: string[];
  tags?: string[];
  source: string;
  jobUrl?: string;
  sourceId?: string;
  cvUrl?: string;
  uploadedAt?: Date;
}

export interface UserPreferences {
  keywords: string[];
  minSalary: number;
  maxSalary?: number;
  locations: string[];
  jobTypes: string[];
  emailFrequency: 'daily' | 'weekly' | 'monthly' | 'never';
  sectorGeneral?: string;
  experience?: 'Sin experiencia' | 'Junior' | 'Mid' | 'Senior';
  modality?: 'Remoto' | 'Presencial' | 'Híbrido';
  enableNotifications?: boolean;
}

export interface JobReport {
  totalJobs: number;
  avgSalary: number;
  topSkills: { name: string; count: number }[] | string[];
  jobsBySource: { source: string; count: number }[];
  generatedAt: string;
}

export interface RecruiterProfile {
  uid: string;
  companyName: string;
  industry: string;
  companyDescription: string;
  contactEmail: string;
}

export interface StudentProfile {
  uid: string;
  name?: string;
  headline?: string;
  skills?: string[];
  education?: string[];
  cvUrl?: string | null;
  phone?: string;
}

export interface Application {
  id: string;
  jobId: string;
  applicantId: string;
  applicationDate: number;
  status: 'Applied' | 'Reviewing' | 'Interview' | 'Rejected' | 'Hired';
  applicantName: string;
  applicantEmail: string;
  cvReference: string;
}
