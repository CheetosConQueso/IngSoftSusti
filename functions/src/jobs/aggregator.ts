// old path: functions/src/api/aggregator.ts
// new path: functions/src/jobs/aggregator.ts
// Comentario: Se ha movido la lógica del agregador de trabajos a la carpeta de dominio 'jobs' para una mejor organización.

import { onSchedule } from 'firebase-functions/v2/scheduler';
import { logger } from 'firebase-functions';
import { defineSecret } from 'firebase-functions/params';
import * as admin from 'firebase-admin';
import { createHash } from 'crypto';
import { db } from '../core/firebase';
import { JobListing } from '../types';

const JSEARCH_API_KEY = defineSecret('JSEARCH_API_KEY');
const DAILY_MIDNIGHT_SCHEDULE = '0 0 * * *';

interface JSearchJob {
  job_id: string;
  employer_name?: string;
  job_title?: string;
  job_description?: string;
  job_apply_link?: string;
  job_city?: string;
  job_country?: string;
  job_posted_at_timestamp?: number;
  job_required_skills?: string[];
  job_employment_type?: string;
  job_min_salary?: number | null;
  job_max_salary?: number | null;
  job_salary_currency?: string | null;
}
interface JSearchResponse {
  data: JSearchJob[];
}

function generateSearchKeywords(job: {
  title?: string | null;
  companyDisplayName?: string | null;
  description?: string | null;
  skills?: string[] | null;
  location?: string | null;
}): string[] {
  const textCorpus = [
    job.title,
    job.companyDisplayName,
    job.description,
    job.location,
    ...(job.skills || []),
  ]
    .join(' ')
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ');

  const words = textCorpus.split(/\s+/);
  const uniqueWords = new Set(words.filter((word) => word.length > 2));

  const searchTokens = new Set<string>();
  uniqueWords.forEach((word) => {
    searchTokens.add(word);
    for (let i = 3; i <= word.length; i++) {
      searchTokens.add(word.substring(0, i));
    }
  });

  return Array.from(searchTokens);
}

function mapJSearchJobToJobListing(rawJob: JSearchJob): JobListing | null {
  if (!rawJob.job_apply_link || !rawJob.job_title) {
    return null;
  }

  const jobId = createHash('md5').update(rawJob.job_apply_link).digest('hex');

  const jobData: Omit<JobListing, '_searchKeywords'> = {
    id: jobId,
    sourceId: rawJob.job_id,
    title: rawJob.job_title, // Ya validado que no es nulo
    company: rawJob.employer_name || 'Empresa Desconocida',
    location: rawJob.job_city || rawJob.job_country || 'Ubicación no especificada',
    description: rawJob.job_description || '',
    jobUrl: rawJob.job_apply_link,
    source: 'JSearch',
    postedAt: rawJob.job_posted_at_timestamp
      ? admin.firestore.Timestamp.fromMillis(rawJob.job_posted_at_timestamp * 1000)
      : admin.firestore.Timestamp.now(),
    lastValidatedAt: admin.firestore.Timestamp.now(),
    skills: rawJob.job_required_skills || [],
    employmentType: rawJob.job_employment_type
      ? rawJob.job_employment_type.toUpperCase()
      : 'NO_SPECIFIED',
    status: 'active',
    salary: undefined, // Inicializar como undefined
  };

  const minSalary = rawJob.job_min_salary;
  const maxSalary = rawJob.job_max_salary;
  const currency = rawJob.job_salary_currency;

  if (currency && (minSalary !== null || maxSalary !== null)) {
    jobData.salary = {
      min: minSalary ?? undefined,
      max: maxSalary ?? undefined,
      currency: currency,
    };
  }

  const finalJobData: JobListing = {
    ...jobData,
    _searchKeywords: generateSearchKeywords({
    title: jobData.title,
    companyDisplayName: jobData.company,
    description: jobData.description,
    skills: jobData.skills,
    location: jobData.location,
  })};

  return finalJobData;
}

async function fetchFromJSearch(): Promise<JobListing[]> {
  const apiKey = JSEARCH_API_KEY.value();
  if (!apiKey) {
    logger.warn('JSEARCH_API_KEY no está configurada. Saltando agregador de JSearch.');
    return [];
  }

  const query = process.env.JOB_AGGREGATOR_QUERY || 'software developer';
  const pagesToFetch = 3;
  const url = `https://jsearch.p.rapidapi.com/search?query=${encodeURIComponent(query)}&num_pages=${pagesToFetch}`;

  try {
    logger.info(`Iniciando búsqueda en JSearch con la consulta: "${query}"`);
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'X-RapidAPI-Key': apiKey,
        'X-RapidAPI-Host': 'jsearch.p.rapidapi.com',
      },
    });

    if (!response.ok) {
      const errorBody = await response.text();
      logger.error(`Error al contactar JSearch API: ${response.status}. Cuerpo: ${errorBody}`);
      return [];
    }

    const { data: jobs } = (await response.json()) as JSearchResponse;
    if (!jobs || !Array.isArray(jobs)) {
      logger.warn('La respuesta de JSearch no contenía un array de trabajos válido.');
      return [];
    }

    logger.info(`JSearch encontró ${jobs.length} trabajos.`);
    return jobs.map(mapJSearchJobToJobListing).filter((j): j is JobListing => j !== null);
  } catch (error) {
    logger.error('Error fatal en fetchFromJSearch:', error);
    return [];
  }
}

export async function runJobAggregator() {
  const version = '1.1.0';
  logger.info(`Iniciando el orquestador del agregador de trabajos (v${version})...`);

  const sourcePromises = [fetchFromJSearch()];

  const settledResults = await Promise.allSettled(sourcePromises);
  const successfulJobs = settledResults
    .filter((result) => {
      if (result.status === 'rejected') {
        logger.error('Una fuente del agregador falló:', result.reason);
        return false;
      }
      return true;
    })
    .map((result) => (result as PromiseFulfilledResult<JobListing[]>).value);

  const allJobs = successfulJobs.flat();

  if (allJobs.length === 0) {
    logger.info('Ninguna fuente de trabajos devolvió resultados. Finalizando.');
    return;
  }

  const BATCH_SIZE = 10;
  let totalProcessed = 0;

  for (let i = 0; i < allJobs.length; i += BATCH_SIZE) {
    const chunk = allJobs.slice(i, i + BATCH_SIZE);
    const batch = db.batch();

    chunk.forEach((jobData) => {
      const jobRef = db.collection('jobs').doc(jobData.id);
      batch.set(jobRef, jobData, { merge: true });
    });

    await batch.commit();
    totalProcessed += chunk.length;
    logger.info(`Lote de ${chunk.length} trabajos procesado. Total hasta ahora: ${totalProcessed}`);
  }

  logger.info(
    `Agregador completado. Se procesaron (creado/actualizado) ${totalProcessed} trabajos.`
  );
}

export const scheduledJobAggregator = onSchedule(
  {
    schedule: process.env.JOB_AGGREGATOR_SCHEDULE || DAILY_MIDNIGHT_SCHEDULE,
    memory: '512MiB',
    secrets: [JSEARCH_API_KEY],
  },
  runJobAggregator
);
