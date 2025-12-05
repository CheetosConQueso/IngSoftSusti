/**
 * Tipos para el sistema de procesamiento de empleos
 */
export interface RawJobSource {
    id: string;
    name: string;
    type: 'talent_solution' | 'linkedin' | 'indeed' | 'jsearch' | 'other';
    endpoint: string;
    credentials?: {
        apiKey?: string;
        projectId?: string;
    };
    isActive: boolean;
    syncInterval: number;
    lastSync?: Date;
    createdAt: Date;
    updatedAt: Date;
}
export interface RawJob {
    id: string;
    sourceId: string;
    externalId: string;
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
    rawData: Record<string, any>;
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
    matchScore: number;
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
    id: string;
    userId: string;
    userEmail: string;
    jobIds: string[];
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
