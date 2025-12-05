/**
 * Servicio para Google Cloud Talent Solution API
 * Busca empleos desde la API oficial de Google
 */

import { JobServiceClient } from '@google-cloud/talent';
import { RawJob } from '../utils/types';
import * as functions from 'firebase-functions';

const TALENT_SOLUTION_PROJECT_ID = 'chapatuchamba-cdd3a'; // Tu project ID

interface TalentSolutionSearchParams {
  query?: string;
  location?: string;
  pageSize?: number;
  language?: string;
}

export class TalentSolutionService {
  private client: JobServiceClient;
  private projectId: string;

  constructor(projectId: string = TALENT_SOLUTION_PROJECT_ID) {
    this.projectId = projectId;
    // El cliente automáticamente usa las credenciales de Firebase
    this.client = new JobServiceClient();
  }

  /**
   * Busca empleos en Google Cloud Talent Solution
   */
  async searchJobs(params: TalentSolutionSearchParams): Promise<RawJob[]> {
    try {
      const parent = `projects/${this.projectId}`;

      // Construye el filtro de búsqueda
      const filters = [];

      if (params.location) {
        filters.push({
          locations: {
            values: [params.location],
          },
        });
      }

      if (params.query) {
        filters.push({
          query: params.query,
        });
      }

      // Realiza la búsqueda
      const request = {
        parent,
        searchMode: 'JOB_SEARCH' as const,
        requestMetadata: {
          userAgent: 'chapatuchamba/1.0',
          locale: params.language || 'es',
        },
        jobQuery: {
          query: params.query || '',
          locationFilters: params.location
            ? [
                {
                  address: params.location,
                  distanceInMiles: 50,
                },
              ]
            : [],
        },
        pageSize: params.pageSize || 50,
      };

      const response = await this.client.searchJobs(request as any);

      if (!response[0] || !response[0].matchingJobs) {
        return [];
      }

      return this.formatTalentSolutionResults(response[0].matchingJobs);
    } catch (error) {
      functions.logger.error('[TALENT_SOLUTION] Error searching jobs:', error);
      throw error;
    }
  }

  /**
   * Formatea los resultados de Google Cloud Talent Solution
   */
  private formatTalentSolutionResults(jobs: any[]): RawJob[] {
    return jobs.map((job: any) => ({
      id: `talent-${job.job?.name?.split('/')?.pop() || Date.now()}`,
      sourceId: 'google-talent-solution',
      externalId: job.job?.name || '',
      title: job.job?.title || 'Sin título',
      company: job.job?.companyName || 'Empresa no especificada',
      location: this.extractLocation(job.job?.locations) || 'No especificada',
      description: job.job?.description?.substring(0, 2000),
      salaryMin: job.job?.compensation?.entries?.[0]?.amount?.currencyCode
        ? parseInt(job.job.compensation.entries[0].amount.amount)
        : undefined,
      salaryMax: job.job?.compensation?.entries?.[0]?.maxAmount
        ? parseInt(job.job.compensation.entries[0].maxAmount)
        : undefined,
      salaryCurrency: job.job?.compensation?.entries?.[0]?.amount?.currencyCode || 'USD',
      employmentType: this.mapEmploymentType(job.job?.employmentTypes?.[0]),
      skills: job.job?.skillTypes?.map((s: any) => s.name) || [],
      requirements: job.job?.qualifications || [],
      jobUrl: job.job?.jobLink || job.job?.url || '',
      postedDate: job.job?.postingPublishTime ? new Date(job.job.postingPublishTime) : new Date(),
      expiryDate: job.job?.postingExpireTime ? new Date(job.job.postingExpireTime) : undefined,
      rawData: job,
      fetchedAt: new Date(),
      createdAt: new Date(),
    }));
  }

  /**
   * Extrae la ubicación principal del trabajo
   */
  private extractLocation(locations: any[]): string | undefined {
    if (!locations || locations.length === 0) return undefined;
    return locations[0]?.displayName || locations[0] || undefined;
  }

  /**
   * Mapea tipos de empleo de Google a nuestro estándar
   */
  private mapEmploymentType(type: string): RawJob['employmentType'] {
    const mapping: Record<string, RawJob['employmentType']> = {
      FULL_TIME: 'full-time',
      PART_TIME: 'part-time',
      CONTRACT: 'contract',
      TEMPORARY: 'temporary',
      INTERN: 'internship',
    };
    return mapping[type?.toUpperCase()] || undefined;
  }

  /**
   * Obtiene detalles completos de un trabajo específico
   */
  async getJobDetails(jobName: string): Promise<any> {
    try {
      const request = {
        name: jobName,
      };
      const response = await this.client.getJob(request);
      return response[0];
    } catch (error) {
      functions.logger.error('[TALENT_SOLUTION] Error getting job details:', error);
      throw error;
    }
  }

  /**
   * Lista todos los empleos activos
   */
  async listAllJobs(pageSize: number = 100): Promise<RawJob[]> {
    try {
      const parent = `projects/${this.projectId}`;
      const request = {
        parent,
        pageSize,
      };

      const response = await this.client.listJobs(request);

      if (!response[0] || !Array.isArray(response[0])) {
        return [];
      }

      return this.formatTalentSolutionResults(response[0] as any);
    } catch (error) {
      functions.logger.error('[TALENT_SOLUTION] Error listing jobs:', error);
      throw error;
    }
  }
}

// Instancia singleton
let talentSolutionService: TalentSolutionService | null = null;

export function getTalentSolutionService(): TalentSolutionService {
  if (!talentSolutionService) {
    talentSolutionService = new TalentSolutionService();
  }
  return talentSolutionService;
}
