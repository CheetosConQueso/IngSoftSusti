import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onRequest } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';
import { logger } from 'firebase-functions';
import { JobServiceClient, protos } from '@google-cloud/talent';

import { JobListing, UserPreferences } from './types';

const db = admin.firestore();

let talentClient: JobServiceClient | null = null;

/**
 * Obtiene una instancia del cliente de Talent Solution, inicializándola solo si es necesario.
 */
export function getTalentClient(): JobServiceClient {
  if (talentClient === null) {
    talentClient = new JobServiceClient();
  }
  return talentClient;
}

/**
 * Parsea la información de compensación de la respuesta de Cloud Talent Solution.
 */
function parseCompensation(
  compInfo: protos.google.cloud.talent.v4.ICompensationInfo | null | undefined
): { min: number; max: number; currency: string } | undefined {
  const range = compInfo?.entries?.[0]?.range;
  if (!range?.minCompensation && !range?.maxCompensation) {
    return undefined;
  }

  const minComp = range.minCompensation;
  const maxComp = range.maxCompensation;

  const min = minComp ? Number(minComp.units || 0) + (minComp.nanos || 0) / 1_000_000_000 : 0;
  const max = maxComp ? Number(maxComp.units || 0) + (maxComp.nanos || 0) / 1_000_000_000 : 0;

  if (min === 0 && max === 0) {
    return undefined;
  }

  return {
    min,
    max: max || min,
    currency: minComp?.currencyCode || maxComp?.currencyCode || 'USD',
  };
}
/**
 * Lógica principal para el agregador de empleos.
 * Busca nuevas ofertas y las guarda en Firestore.
 */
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

    // Construir la solicitud para la API de Talent Solution
    const request = {
      parent: parent,
      requestMetadata: {
        userId: 'job-aggregator-function',
        sessionId: `session-${Date.now()}`,
        domain: 'careers.chapatuchamba.com', // Dominio de tu app
      },
      jobQuery: {
        query:
          process.env.JOB_AGGREGATOR_QUERY || '("software developer" OR "ingeniero de software")',
        // Puedes agregar más filtros como locationFilters, companyDisplayNames, etc.
      },
      jobView: protos.google.cloud.talent.v4.JobView.JOB_VIEW_FULL,
      pageSize: 50, // Traer hasta 50 trabajos por ejecución
    };

    const [response] = await client.searchJobs(request);
    const matchingJobs = response.matchingJobs || [];

    if (matchingJobs.length === 0) {
      logger.info('No se encontraron nuevos trabajos en esta ejecución.');
      return;
    }

    const batch = db.batch();
    let jobsProcessedCount = 0;

    // Itera sobre TODOS los trabajos encontrados.
    // El método `batch.set()` con un ID de documento específico se encarga de
    // crear el documento si no existe, o de sobrescribirlo por completo si ya existe.
    // Esto asegura que los datos en Firestore siempre estén frescos.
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
        salary: parseCompensation(job.compensationInfo),
        lastValidatedAt: admin.firestore.Timestamp.now(),
        // Los skills pueden venir en atributos custom o deben ser extraídos
        skills: [],
        employmentType: job.employmentTypes?.[0]
          ? protos.google.cloud.talent.v4.EmploymentType[job.employmentTypes[0]]
          : 'NO_SPECIFIED',
      };
      batch.set(jobRef, newJob); // `set` crea o sobrescribe el documento.
      jobsProcessedCount++;
    }

    await batch.commit();
    logger.info(
      `Agregador completado. Se procesaron (creado/actualizado) ${jobsProcessedCount} de ${matchingJobs.length} trabajos encontrados.`
    );
  } catch (error: any) {
    if (error.code === 7) {
      logger.error(
        'Error de Permiso: Asegúrate de que la API Cloud Talent Solution esté habilitada en tu proyecto de Google Cloud.'
      );
    }
    logger.error('Error en runJobAggregator:', error);
    return;
  }
}

/**
 * Se ejecuta cada hora para buscar nuevas ofertas de trabajo usando la API
 * de Google Cloud Talent Solution y las guarda en la colección `jobs`.
 */
export const jobAggregator = onSchedule(
  {
    schedule: process.env.JOB_AGGREGATOR_SCHEDULE || 'every 60 minutes',
    memory: '512MiB',
  },
  runJobAggregator
);

/**
 * Lógica principal para el validador de empleos.
 * Verifica la validez de las URLs y elimina las inválidas.
 */
export async function runJobValidator() {
  logger.info('Iniciando runJobValidator...');
  const jobsRef = db.collection('jobs');
  // Valida los 25 trabajos más antiguos que no han sido validados
  const snapshot = await jobsRef.orderBy('lastValidatedAt', 'asc').limit(25).get();

  if (snapshot.empty) {
    logger.info('No hay trabajos para validar.');
    return;
  }

  const updateBatch = db.batch();
  const deletionPromises: Promise<void>[] = [];

  for (const doc of snapshot.docs) {
    const job = doc.data() as JobListing;
    if (!job.jobUrl) continue;

    try {
      // Usamos fetch, que está disponible globalmente en el entorno de Node.js de Cloud Functions
      const res = await fetch(job.jobUrl, { method: 'HEAD', signal: AbortSignal.timeout(5000) });
      // Si la URL es válida, actualiza la fecha de validación
      if (res.ok) {
        updateBatch.update(doc.ref, { lastValidatedAt: admin.firestore.Timestamp.now() });
      } else if (res.status >= 400 && res.status < 500) {
        // Si es un error del cliente (404, 410), la oferta ya no existe.
        logger.warn(`Trabajo inválido (status ${res.status}): ${job.id}. Eliminando.`);
        deletionPromises.push(deleteJobAndDanglingReferences(doc.id));
      } else {
        // Si es un error del servidor (5xx), no hacemos nada.
        // Se reintentará en la próxima ejecución del validador.
        logger.warn(
          `El servidor del trabajo ${job.id} devolvió un error temporal (status ${res.status}). Se reintentará más tarde.`
        );
      }
    } catch (error) {
      // Si la URL no es alcanzable (timeout, DNS error, etc.), elimina la oferta
      logger.warn(`Trabajo inalcanzable (error de red): ${job.id}. Eliminando.`, error);
      deletionPromises.push(deleteJobAndDanglingReferences(doc.id));
    }
  }

  // Ejecuta todas las actualizaciones y eliminaciones en paralelo
  await Promise.all([updateBatch.commit(), ...deletionPromises]);

  if (deletionPromises.length > 0) {
    logger.info(
      `Validador completado. Se eliminaron ${deletionPromises.length} trabajos inválidos y sus referencias.`
    );
  } else {
    logger.info('Validador completado. Todos los trabajos verificados son válidos.');
  }
  return;
}

/**
 * Se ejecuta cada 30 minutos para verificar la validez de las URLs de las ofertas.
 * Si una URL no es válida (ej. devuelve 404), la oferta se elimina.
 */
export const jobValidator = onSchedule(
  {
    schedule: process.env.JOB_VALIDATOR_SCHEDULE || 'every 30 minutes',
  },
  runJobValidator
);

/**
 * Elimina un trabajo de la colección principal y busca y elimina todas las
 * referencias a él en las subcolecciones 'saved_jobs' de los usuarios.
 * Requiere un índice de Collection Group en Firestore:
 * - Colección: saved_jobs
 * - Campos: jobId (Ascendente)
 */
async function deleteJobAndDanglingReferences(jobId: string): Promise<void> {
  const jobRef = db.collection('jobs').doc(jobId);
  const savedJobsQuery = db.collectionGroup('saved_jobs').where('jobId', '==', jobId);
  const savedJobsSnapshot = await savedJobsQuery.get();

  const deleteBatch = db.batch();
  deleteBatch.delete(jobRef); // Elimina el trabajo principal
  savedJobsSnapshot.docs.forEach((doc) => deleteBatch.delete(doc.ref)); // Elimina cada referencia

  await deleteBatch.commit();
  logger.info(
    `Fan-out delete para job ${jobId} completado. Se eliminaron ${savedJobsSnapshot.size} referencias.`
  );
}

/**
 * Lógica principal para el motor de recomendaciones.
 * Genera recomendaciones personalizadas para cada usuario.
 */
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
      .slice(0, 20); // Top 20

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

/**
 * Se ejecuta una vez al día para generar recomendaciones personalizadas
 * para cada usuario y las guarda en `users/{userId}/recommendations`.
 */
export const recommendationEngine = onSchedule(
  {
    schedule: process.env.RECOMMENDATION_ENGINE_SCHEDULE || 'every 24 hours',
  },
  runRecommendationEngine
);

/**
 * Calcula un score de coincidencia (0-1) entre una oferta y las preferencias del usuario.
 * Esta es la lógica de backend que alimenta el motor de recomendaciones.
 */
export function calculateJobMatchScore(job: JobListing, prefs: UserPreferences): number {
  let score = 0;
  const weights = {
    // Los valores por defecto se usan si las variables de entorno no están definidas
    keywords: parseFloat(process.env.RECOMMENDATION_WEIGHT_KEYWORDS || '0.5'),
    location: parseFloat(process.env.RECOMMENDATION_WEIGHT_LOCATION || '0.3'),
    salary: parseFloat(process.env.RECOMMENDATION_WEIGHT_SALARY || '0.2'),
  };

  // 1. Coincidencia por palabras clave (50%)
  const jobText = `${job.title} ${job.description} ${(job.skills || []).join(' ')}`.toLowerCase();
  const userKeywords = (prefs.keywords || [])
    .map((k: string) => k.toLowerCase())
    .filter((k: string) => k.length > 1);

  if (userKeywords.length > 0) {
    const matchedKeywords = userKeywords.filter((keyword: string) => jobText.includes(keyword));
    score += (matchedKeywords.length / userKeywords.length) * weights.keywords;
  }

  // 2. Coincidencia por ubicación (30%)
  const jobLocation = job.location?.toLowerCase() || '';
  const userLocations = (prefs.locations || []).map((l: string) => l.toLowerCase()).filter(Boolean);
  const wantsRemote = userLocations.includes('remote');

  if (userLocations.length > 0) {
    const locationMatch = userLocations.some(
      (loc: string) => loc !== 'remote' && jobLocation.includes(loc)
    );
    // Bonus si el trabajo es remoto y el usuario lo quiere, O si la ubicación coincide.
    if ((wantsRemote && jobLocation.includes('remote')) || locationMatch) {
      score += weights.location;
    }
  } else {
    // Si el usuario no especifica ubicación, se le da un bonus parcial.
    // Asumimos que está abierto a cualquier ubicación.
    score += weights.location * 0.5;
  }

  // 3. Coincidencia por salario (20%)
  if (prefs.minSalary > 0) {
    const jobMinSalary = job.salary?.min || 0;
    if (jobMinSalary >= prefs.minSalary) {
      score += weights.salary;
    } else if (jobMinSalary > 0) {
      // Penalización parcial si el salario es menor pero existe
      const ratio = jobMinSalary / prefs.minSalary;
      score += weights.salary * ratio * 0.5;
    }
  } else {
    // Si el usuario no especifica salario, se le da un pequeño bonus
    score += weights.salary * 0.5;
  }

  return Math.min(score, 1); // Normalizar a un máximo de 1
}

/**
 * =============================================================================
 * FUNCIÓN DE PRUEBA
 * =============================================================================
 */

/**
 * Endpoint de prueba para verificar la conexión con la API de Cloud Talent Solution.
 * Al acceder a su URL, intentará una búsqueda de empleos y devolverá el resultado.
 */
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

    // Mejora: Evitar 'as any' definiendo localmente el tipo esperado si la biblioteca no está actualizada.
    type SearchJobsResponseWithTotal = protos.google.cloud.talent.v4.ISearchJobsResponse & {
      estimatedTotalSize?: number;
    };

    const result = {
      message: `Prueba exitosa. Se encontraron ${response.matchingJobs?.length || 0} trabajos.`,
      // The 'estimatedTotalSize' property exists on the runtime object, but the type
      // definitions might be out of sync. Casting to 'any' bypasses the compile-time
      // check while allowing us to access the property.
      estimatedTotalSize: (response as SearchJobsResponseWithTotal).estimatedTotalSize,
    };

    logger.info('Respuesta de la API:', result);
    res.status(200).json(result);
  } catch (error: any) {
    logger.error('Error en la prueba de conexión con CTS API:', error);
    if (error.code === 7) {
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
