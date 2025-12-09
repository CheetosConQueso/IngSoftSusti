import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onRequest } from 'firebase-functions/v2/https';
import { onMessagePublished } from 'firebase-functions/v2/pubsub';
import * as admin from 'firebase-admin';
import { logger } from 'firebase-functions';
import { protos } from '@google-cloud/talent';
import { getTalentClient } from './core/clients';
import { JobListing, UserPreferences } from './types';
import { parseCompensation } from './utils';

const db = admin.firestore();
export async function runJobAggregator() {
  logger.info('Iniciando runJobAggregator...');
  const projectId = process.env.GCLOUD_PROJECT;
  if (!projectId) {
    logger.error('GCLOUD_PROJECT no está definido. Saliendo.');
    return;
  }
  const parent = `projects/${projectId}`;

  try {
    const client = getTalentClient();

    const request = {
      parent: parent,
      requestMetadata: {
        userId: 'job-aggregator-function',
        sessionId: `session-${Date.now()}`,
        domain: 'careers.chapatuchamba.com',
      },
      jobQuery: {
        query:
          process.env.JOB_AGGREGATOR_QUERY || '("software developer" OR "ingeniero de software")',
      },
      jobView: protos.google.cloud.talent.v4.JobView.JOB_VIEW_FULL,
      pageSize: 50,
    };

    const [response] = await client.searchJobs(request);
    const matchingJobs = response.matchingJobs || [];

    if (matchingJobs.length === 0) {
      logger.info('No se encontraron nuevos trabajos en esta ejecución.');
      return;
    }

    const batch = db.batch();
    let jobsProcessedCount = 0;

    for (const matchingJob of matchingJobs) {
      const job = matchingJob.job;
      if (!job?.requisitionId || !job.applicationInfo?.uris?.[0]) {
        continue;
      }

      const jobId = job.requisitionId;
      const jobRef = db.collection('jobs').doc(jobId);

      const newJob: JobListing = {
        id: jobId,
        sourceId: jobId,
        title: job.title || 'Sin Título',
        company: job.companyDisplayName || 'Empresa Desconocida',
        location: job.addresses?.[0] || 'Ubicación no especificada',
        description: job.description || '',
        jobUrl: job.applicationInfo.uris[0],
        source: 'Cloud Talent Solution',
        postedAt:
          job.postingPublishTime && job.postingPublishTime.seconds
            ? new admin.firestore.Timestamp(
                Number(job.postingPublishTime.seconds),
                job.postingPublishTime.nanos || 0
              )
            : admin.firestore.Timestamp.now(),
        salary: parseCompensation(job.compensationInfo) ?? undefined,
        lastValidatedAt: admin.firestore.Timestamp.now(),
        skills: [],
        employmentType: job.employmentTypes?.[0]
          ? protos.google.cloud.talent.v4.EmploymentType[job.employmentTypes[0]]
          : 'NO_SPECIFIED',
        status: 'active',
      };
      batch.set(jobRef, newJob);
      jobsProcessedCount++;
    }

    await batch.commit();
    logger.info(
      `Agregador completado. Se procesaron (creado/actualizado) ${jobsProcessedCount} de ${matchingJobs.length} trabajos encontrados.`
    );
  } catch (error: unknown) {
    if (typeof error === 'object' && error !== null && 'code' in error && (error as { code: unknown }).code === 7) {
      logger.error(
        'Error de Permiso: Asegúrate de que la API Cloud Talent Solution esté habilitada en tu proyecto de Google Cloud.'
      );
    }
    logger.error('Error en runJobAggregator:', error);
    return;
  }
}

export const scheduledJobAggregator = onSchedule(
  {
    schedule: process.env.JOB_AGGREGATOR_SCHEDULE || 'every 60 minutes',
    memory: '512MiB',
  },
  runJobAggregator
);

export async function runJobValidator() {
  logger.info('Iniciando runJobValidator...');
  const jobsRef = db.collection('jobs');
  const snapshot = await jobsRef.orderBy('lastValidatedAt', 'asc').limit(25).get();

  if (snapshot.empty) {
    logger.info('No hay trabajos para validar.');
    return;
  }

  const validationPromises = snapshot.docs.map(async (doc) => {
    const job = doc.data() as JobListing;
    if (!job.jobUrl) {
      logger.info(`Trabajo ${job.id} no tiene URL, saltando validación.`);
      return;
    }

    try {
      const res = await fetch(job.jobUrl, { method: 'HEAD', signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        await doc.ref.update({ lastValidatedAt: admin.firestore.Timestamp.now() });
      } else if (res.status >= 400 && res.status < 500) {
        logger.warn(`Trabajo inválido (status ${res.status}): ${job.id}. Eliminando.`);
        await deleteJobAndDanglingReferences(doc.id);
      } else {
        logger.warn(
          `El servidor del trabajo ${job.id} devolvió un error temporal (status ${res.status}). Se reintentará más tarde.`
        );
      }
    } catch (error: unknown) {
      logger.warn(`Trabajo inalcanzable (error de red): ${job.id}. Eliminando.`, error);
      await deleteJobAndDanglingReferences(doc.id);
    }
  });

  const results = await Promise.allSettled(validationPromises);

  const failedCount = results.filter((r) => r.status === 'rejected').length;
  if (failedCount > 0) {
    logger.error(
      `Validador completado con ${failedCount} errores inesperados. Revisa los logs anteriores.`
    );
  }

  logger.info('Proceso de validación de trabajos completado.');
  return;
}

export const scheduledJobValidator = onSchedule(
  {
    schedule: process.env.JOB_VALIDATOR_SCHEDULE || 'every 30 minutes',
  },
  runJobValidator
);

export const handleJobValidationRequest = onMessagePublished(
  'trigger-job-validation',
  async (event) => {
    const triggeredBy = event.data.message.json?.triggeredBy || 'unknown';
    logger.info(`Job Validator activado manualmente por: ${triggeredBy}`);
    await runJobValidator();
  }
);

async function deleteJobAndDanglingReferences(jobId: string): Promise<void> {
  const jobRef = db.collection('jobs').doc(jobId);
  const savedJobsQuery = db.collectionGroup('saved_jobs').where('jobId', '==', jobId);
  const savedJobsSnapshot = await savedJobsQuery.get();

  const deleteBatch = db.batch();
  deleteBatch.delete(jobRef);
  savedJobsSnapshot.docs.forEach((doc) => deleteBatch.delete(doc.ref));

  await deleteBatch.commit();
  logger.info(
    `Fan-out delete para job ${jobId} completado. Se eliminaron ${savedJobsSnapshot.size} referencias.`
  );
}

export async function runRecommendationEngine() {
  logger.info('Iniciando runRecommendationEngine...');
  const usersSnapshot = await db.collection('users').get();
  const jobsSnapshot = await db.collection('jobs').orderBy('postedAt', 'desc').limit(500).get();
  const allJobs = jobsSnapshot.docs.map((doc) => doc.data() as JobListing);

  if (usersSnapshot.empty || jobsSnapshot.empty) {
    logger.info('No users or jobs to process for recommendations.');
    return;
  }

  const processUserRecommendations = async (userDoc: admin.firestore.QueryDocumentSnapshot) => {
    const userId = userDoc.id;
    const prefs = userDoc.data()?.preferences as UserPreferences | undefined;

    if (!prefs) {
      logger.info(`Usuario ${userId} no tiene preferencias, saltando.`);
      return;
    }

    const scoredJobs = allJobs
      .map((job) => ({
        job,
        score: calculateJobMatchScore(job, prefs),
      }))
      .filter(({ score }) => {
        const threshold = parseFloat(process.env.RECOMMENDATION_SCORE_THRESHOLD || '0.4');
        return score >= threshold;
      })
      .sort(({ score: a }, { score: b }) => b - a)
      .slice(0, 20);

    if (scoredJobs.length > 0) {
      const recommendation = {
        generatedAt: admin.firestore.Timestamp.now(),
        jobs: scoredJobs.map((j) => ({ jobId: j.job.id, score: j.score })),
      };
      const today = new Date().toISOString().split('T')[0];
      await db.collection(`users/${userId}/recommendations`).doc(today).set(recommendation);
      logger.info(`Recommendations generated for user ${userId}.`);
    }
  };

  await Promise.all(usersSnapshot.docs.map(processUserRecommendations));

  logger.info('Motor de recomendaciones completado.');
  return;
}

export const recommendationEngine = onSchedule(
  {
    schedule: process.env.RECOMMENDATION_ENGINE_SCHEDULE || 'every 24 hours',
  },
  runRecommendationEngine
);

export function calculateJobMatchScore(job: JobListing, prefs: UserPreferences): number {
  let score = 0;
  const weights = {
    keywords: parseFloat(process.env.RECOMMENDATION_WEIGHT_KEYWORDS || '0.5'),
    location: parseFloat(process.env.RECOMMENDATION_WEIGHT_LOCATION || '0.3'),
    salary: parseFloat(process.env.RECOMMENDATION_WEIGHT_SALARY || '0.2'),
  };

  const jobText = `${job.title} ${job.description} ${(job.skills || []).join(' ')}`.toLowerCase();
  const userKeywords = (prefs.keywords || [])
    .map((k: string) => k.toLowerCase())
    .filter((k: string) => k.length > 1);

  if (userKeywords.length > 0) {
    const matchedKeywords = userKeywords.filter((keyword: string) => jobText.includes(keyword));
    score += (matchedKeywords.length / userKeywords.length) * weights.keywords;
  }

  const jobLocation = job.location?.toLowerCase() || '';
  const userLocations = (prefs.locations || []).map((l: string) => l.toLowerCase()).filter(Boolean);
  const wantsRemote = userLocations.includes('remote');

  if (userLocations.length > 0) {
    const locationMatch = userLocations.some(
      (loc: string) => loc !== 'remote' && jobLocation.includes(loc)
    );
    if ((wantsRemote && jobLocation.includes('remote')) || locationMatch) {
      score += weights.location;
    }
  } else {
    score += weights.location * 0.5;
  }

  if (prefs.minSalary > 0) {
    const jobMinSalary = job.salary?.min || 0;
    if (jobMinSalary >= prefs.minSalary) {
      score += weights.salary;
    } else if (jobMinSalary > 0) {
      const ratio = jobMinSalary / prefs.minSalary;
      score += weights.salary * ratio * 0.5;
    }
  } else {
    score += weights.salary * 0.5;
  }

  return Math.min(score, 1);
}

export const probarConexionCTS = onRequest({ memory: '512MiB' }, async (req, res) => {
  logger.info('Iniciando prueba de conexión con CTS API...');
  const projectId = process.env.GCLOUD_PROJECT;
  if (!projectId) {
    const errorMsg = 'Error: GCLOUD_PROJECT no está definido en el entorno.';
    logger.error(errorMsg);
    res.status(500).send(errorMsg);
    return;
  }
  const parent = `projects/${projectId}`;

  try {
    const client = getTalentClient();

    const request = {
      parent: parent,
      requestMetadata: {
        userId: 'api-test-function',
        sessionId: `session-test-${Date.now()}`,
        domain: 'careers.chapatuchamba.com',
      },
      jobQuery: {
        query:
          process.env.JOB_AGGREGATOR_QUERY || '("software developer" OR "ingeniero de software")',
      },
      jobView: protos.google.cloud.talent.v4.JobView.JOB_VIEW_ID_ONLY,
      pageSize: 10,
    };

    logger.info('Enviando solicitud a la API de Talent Solution...');
    const [response] = await client.searchJobs(request);

    type SearchJobsResponseWithTotal = protos.google.cloud.talent.v4.ISearchJobsResponse & {
      estimatedTotalSize?: number;
    };

    const result = {
      message: `Prueba exitosa. Se encontraron ${response.matchingJobs?.length || 0} trabajos.`,
      estimatedTotalSize: (response as SearchJobsResponseWithTotal).estimatedTotalSize,
    };

    logger.info('Respuesta de la API:', result);
    res.status(200).json(result);
  } catch (error: unknown) {
    logger.error('Error en la prueba de conexión con CTS API:', error);
    if (typeof error === 'object' && error !== null && 'code' in error && (error as { code: unknown }).code === 7) {
      res
        .status(500)
        .send(
          'Error de Permiso: Asegúrate de que la API Cloud Talent Solution esté habilitada y que la cuenta de servicio de la función tenga los roles correctos (ej. "Cloud Talent Solution Job Seeker").'
        );
    } else {
      res
        .status(500)
        .json({ message: 'Ocurrió un error al conectar con la API.', errorDetails: error });
    }
  }
});
