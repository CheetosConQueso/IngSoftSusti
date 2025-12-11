/**
 * Servicio para Google Cloud Talent Solution API
 * Busca empleos desde la API oficial de Google
 */

import { JobServiceClient, protos } from '@google-cloud/talent';
import { RawJob } from '../types';
import * as admin from 'firebase-admin';
import * as functions from 'firebase-functions';

// Definir tipos para mayor claridad
type IMatchingJob = protos.google.cloud.talent.v4.SearchJobsResponse.IMatchingJob;
type IJob = protos.google.cloud.talent.v4.IJob;
type EmploymentType = protos.google.cloud.talent.v4.EmploymentType;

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
      // Realiza la búsqueda
      const request = {
        parent,
        requestMetadata: {
          userId: 'chapatuchamba-functions-search',
          sessionId: `session-${Date.now()}`,
          domain: 'careers.chapatuchamba.com',
        },
        jobQuery: {
          query: params.query || '',
          languageCodes: [params.language || 'es'],
          locationFilters: params.location
            ? [
                {
                  address: params.location,
                  distanceInMiles: 20,
                },
              ]
            : [],
        },
        pageSize: params.pageSize || 50,
        jobView: protos.google.cloud.talent.v4.JobView.JOB_VIEW_FULL,
      };

      const [response] = await this.client.searchJobs(request);

      if (!response || !response.matchingJobs) {
        return [];
      }

      return this.formatTalentSolutionResults(response.matchingJobs);
    } catch (error: unknown) {
      functions.logger.error('[TALENT_SOLUTION] Error searching jobs:', error);
      throw error;
    }
  }

  /**
   * Formatea los resultados de Google Cloud Talent Solution
   */
  private formatTalentSolutionResults(matchingJobs: IMatchingJob[]): RawJob[] {
    return matchingJobs
      .map((matchingJob: IMatchingJob) => {
        if (!matchingJob.job) return null;
        return this.formatSingleJob(matchingJob.job, matchingJob);
      })
      .filter((job): job is RawJob => job !== null);
  }

  /**
   * Formatea un objeto de trabajo de la API de Talent Solution a nuestro tipo RawJob.
   * Este método centraliza la lógica de formato para evitar la duplicación.
   */
  private formatSingleJob(job: IJob, rawData: IMatchingJob | IJob): RawJob {
    const compensationEntry = job.compensationInfo?.entries?.find(
      (e) => e.type === protos.google.cloud.talent.v4.CompensationInfo.CompensationType.BASE
    );

    let salaryMin, salaryMax, salaryCurrency;
    if (compensationEntry) {
      if (compensationEntry.range) {
        salaryMin = compensationEntry.range.minCompensation?.units;
        salaryMax = compensationEntry.range.maxCompensation?.units;
        salaryCurrency =
          compensationEntry.range.minCompensation?.currencyCode ||
          compensationEntry.range.maxCompensation?.currencyCode;
      } else if (compensationEntry.amount) {
        salaryMin = compensationEntry.amount.units;
        salaryMax = salaryMin;
        salaryCurrency = compensationEntry.amount.currencyCode;
      }
    }

    return {
      id: `talent-${job.name?.split('/')?.pop() || Date.now()}`,
      sourceId: 'google-talent-solution',
      externalId: job.name || '',
      title: job.title || 'Sin título',
      company: job.companyDisplayName || 'Empresa no especificada',
      location: job.addresses?.[0] || 'No especificada',
      ...(job.description && { description: job.description.substring(0, 2000) }),
      ...(salaryMin && { salaryMin: Number(salaryMin) }),
      ...(salaryMax && { salaryMax: Number(salaryMax) }),
      ...(salaryCurrency && { salaryCurrency }),
      employmentType: this.mapEmploymentType(job.employmentTypes?.[0]),
      skills: [], // La API de Talent Solution no devuelve una lista de skills simple.
      requirements: job.qualifications ? [job.qualifications] : [],
      jobUrl: job.applicationInfo?.uris?.[0] || '',
      postedDate: job.postingPublishTime
        ? new Date(Number(job.postingPublishTime.seconds) * 1000)
        : new Date(),
      expiryDate: job.postingExpireTime
        ? new Date(Number(job.postingExpireTime.seconds) * 1000)
        : undefined,
      rawData: rawData as Record<string, unknown>,
      fetchedAt: admin.firestore.Timestamp.now(),
      createdAt: admin.firestore.Timestamp.now(),
    };
  }

  /**
   * Mapea tipos de empleo de Google a nuestro estándar
   */
  private mapEmploymentType(type: EmploymentType | null | undefined): RawJob['employmentType'] {
    if (type === null || type === undefined) return undefined;
    const typeString = protos.google.cloud.talent.v4.EmploymentType[type];
    const mapping: Record<string, RawJob['employmentType']> = {
      FULL_TIME: 'full-time',
      PART_TIME: 'part-time',
      CONTRACTOR: 'contract',
      CONTRACT_TO_HIRE: 'contract',
      TEMPORARY: 'temporary',
      INTERN: 'internship',
      PER_DIEM: 'temporary',
      OTHER: undefined,
    };
    return mapping[typeString] || undefined;
  }

  /**
   * Obtiene detalles completos de un trabajo específico
   */
  async getJobDetails(jobName: string): Promise<IJob> {
    try {
      const request = {
        name: jobName,
      };
      const [response] = await this.client.getJob(request);
      return response;
    } catch (error: unknown) {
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

      const [jobs] = await this.client.listJobs(request);

      if (!jobs || !Array.isArray(jobs)) {
        return [];
      }

      // Formatear IJob[] a RawJob[]
      return jobs
        .map((job: IJob): RawJob | null => {
          if (!job) return null;
          // Reutilizar la lógica de formato
          return this.formatSingleJob(job, job);
        })
        .filter((job): job is RawJob => job !== null);
    } catch (error: unknown) {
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
