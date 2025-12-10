import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onRequest } from 'firebase-functions/v2/https';
import { onMessagePublished } from 'firebase-functions/v2/pubsub';
import { defineSecret } from 'firebase-functions/params';
import * as admin from 'firebase-admin';
import type { protos } from '@google-cloud/talent';
import { logger } from 'firebase-functions';
import { createHash } from 'crypto';
import { db } from './core/firebase';
import { getTalentClient } from './core/clients';
import { JobListing, UserPreferencesDoc as UserPreferences } from './utils/types';
import * as cors from 'cors';

// --- Tipos para la API de JSearch ---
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
}
interface JSearchResponse {
  data: JSearchJob[];
}

/**
 * Genera un array de palabras clave normalizadas a partir de un trabajo para optimizar las búsquedas.
 * @param job El objeto del trabajo.
 * @returns Un array de strings únicos en minúsculas.
 */
function generateSearchKeywords(job: {
  title?: string | null; // Título del trabajo
  companyDisplayName?: string | null; // Nombre visible de la empresa
  description?: string | null; // Descripción
  skills?: string[] | null; // Habilidades
}): string[] {
  const textCorpus = [job.title, job.companyDisplayName, job.description, ...(job.skills || [])].join(' ');

  // Elimina caracteres especiales, divide por espacios y filtra palabras cortas o vacías.
  const keywords = textCorpus.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/);
  const uniqueKeywords = new Set(keywords.filter((kw) => kw.length > 2));
  return Array.from(uniqueKeywords);
}

// --- Constantes de Programación (Formato Cron) ---
const DAILY_MIDNIGHT_SCHEDULE = '0 0 * * *'; // Se ejecuta todos los días a la medianoche.

// --- Secretos ---
const JSEARCH_API_KEY = defineSecret('JSEARCH_API_KEY');

// --- Agregadores de Fuentes Específicas ---

/**
 * Mapea un trabajo de la API de JSearch a nuestro formato JobListing.
 * @param rawJob El objeto de trabajo crudo de la API de JSearch.
 * @returns Un objeto JobListing o null si el trabajo es inválido.
 */
function mapJSearchJobToJobListing(rawJob: JSearchJob): JobListing | null {
  if (!rawJob.job_apply_link || !rawJob.job_title) {
    return null; // Saltamos trabajos sin URL de aplicación o título, son inútiles.
  }

  // Generamos un ID único y determinista a partir de la URL del trabajo para evitar duplicados.
  const jobId = createHash('md5').update(rawJob.job_apply_link).digest('hex');

  const jobData = {
    id: jobId,
    sourceId: rawJob.job_id,
    title: rawJob.job_title,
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
    _searchKeywords: [] as string[], // Se generarán a continuación
  };

  // Generamos las palabras clave de búsqueda para nuestro motor interno.
  jobData._searchKeywords = generateSearchKeywords({
    title: jobData.title,
    companyDisplayName: jobData.company,
    description: jobData.description,
    skills: jobData.skills,
  });

  return jobData as JobListing;
}

/**
 * Busca trabajos en la API de JSearch.
 */
async function fetchFromJSearch(): Promise<JobListing[]> {
  const apiKey = JSEARCH_API_KEY.value();
  if (!apiKey) {
    logger.warn('JSEARCH_API_KEY no está configurada. Saltando agregador de JSearch.');
    return [];
  }

  const query = process.env.JOB_AGGREGATOR_QUERY || 'software developer';
  const url = `https://jsearch.p.rapidapi.com/search?query=${encodeURIComponent(query)}&num_pages=1`;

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

// --- Orquestador Principal ---

export async function runJobAggregator() {
  const version = '1.1.0'; // Incrementa este número con cada cambio significativo.
  logger.info(`Iniciando el orquestador del agregador de trabajos (v${version})...`);

  // Ejecutar todos los agregadores de fuentes en paralelo
  const sourcePromises = [
    fetchFromJSearch(),
    // fetchFromCTS(), // Se elimina esta línea. CTS es un destino para indexar, no una fuente para agregar.
    // El flujo correcto es: Fuente Externa (JSearch) -> Firestore -> Indexar en CTS.
    // Aquí se podrían añadir más fuentes externas en el futuro.
  ];

  // Usamos Promise.allSettled para que si una fuente falla, las demás puedan continuar.
  const settledResults = await Promise.allSettled(sourcePromises);
  const successfulJobs = settledResults
    .filter((result) => {
      if (result.status === 'rejected') {
        // Logueamos el error de la fuente que falló pero no detenemos el proceso.
        logger.error('Una fuente del agregador falló:', result.reason);
        return false;
      }
      return true;
    })
    .map((result) => (result as PromiseFulfilledResult<JobListing[]>).value);

  const allJobs = successfulJobs.flat(); // Combina los arrays de trabajos de todas las fuentes exitosas

  if (allJobs.length === 0) {
    logger.info('Ninguna fuente de trabajos devolvió resultados. Finalizando.');
    return;
  }

  const batch = db.batch();
  allJobs.forEach((jobData) => {
    const jobRef = db.collection('jobs').doc(jobData.id);
    batch.set(jobRef, jobData, { merge: true });
  });

  await batch.commit();
  logger.info(`Agregador completado. Se procesaron (creado/actualizado) ${allJobs.length} trabajos.`);
}

export const scheduledJobAggregator = onSchedule(
  {
    schedule: process.env.JOB_AGGREGATOR_SCHEDULE || DAILY_MIDNIGHT_SCHEDULE,
    memory: '512MiB',
    secrets: [JSEARCH_API_KEY],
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
    schedule: process.env.JOB_VALIDATOR_SCHEDULE || DAILY_MIDNIGHT_SCHEDULE,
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

/**
 * Decodifica el token de autorización de una solicitud para obtener el UID del usuario.
 * @param req La solicitud HTTP.
 * @returns El UID del usuario o null si no está autenticado.
 */
const getAuthenticatedUid = async (req: {
  headers: { authorization?: string };
}): Promise<string | null> => {
  if (!req.headers.authorization || !req.headers.authorization.startsWith('Bearer ')) {
    return null;
  }
  const idToken = req.headers.authorization.split('Bearer ')[1];
  try {
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    return decodedToken.uid;
  } catch (error: unknown) {
    logger.warn('Failed to verify auth token.', { error });
    return null;
  }
};

// Lista de orígenes permitidos para CORS, para que el frontend pueda llamar a esta función.
const allowedOrigins = ['http://localhost:3000', 'http://192.168.133.79:3000']; // Asegúrate de que estos orígenes son correctos para tu entorno de desarrollo.
const corsHandler = cors.default({ origin: allowedOrigins });

export async function runRecommendationEngine() {
  logger.info('Iniciando runRecommendationEngine...');
  const usersSnapshot = await db.collection('users').get();
  const jobsSnapshot = await db.collection('jobs').orderBy('postedAt', 'desc').limit(500).get();
  const allJobs = jobsSnapshot.docs.map((doc) => doc.data() as JobListing);

  if (usersSnapshot.empty || jobsSnapshot.empty) {
    logger.info('No hay usuarios o trabajos para procesar para las recomendaciones.');
    return;
  }

  const processUserRecommendations = async (userDoc: admin.firestore.QueryDocumentSnapshot) => {
    const userId = userDoc.id;
    const prefs = userDoc.data()?.preferences as UserPreferences | undefined;

    if (!prefs) {
      logger.info(`El usuario ${userId} no tiene preferencias, saltando.`);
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
      logger.info(`Recomendaciones generadas para el usuario ${userId}.`);
    }
  };

  await Promise.all(usersSnapshot.docs.map(processUserRecommendations));

  logger.info('El motor de recomendaciones ha completado.');
  return;
}

export const recommendationEngine = onSchedule(
  {
    schedule: process.env.RECOMMENDATION_ENGINE_SCHEDULE || DAILY_MIDNIGHT_SCHEDULE,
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

/**
 * Endpoint HTTP para buscar trabajos en Cloud Talent Solution.
 * Acepta parámetros de consulta:
 * - q: El texto de búsqueda. Si está vacío, devuelve todos los trabajos.
 * - pageSize: El número de resultados por página.
 * - pageToken: El token para obtener la siguiente página de resultados.
 */
export const searchJobs = onRequest({ memory: '512MiB' }, async (req, res) => {
  // Se envuelve la lógica en el manejador de CORS para permitir peticiones desde el frontend.
  corsHandler(req, res, async () => {
    logger.info('Iniciando búsqueda de trabajos en CTS API...');
    const projectId = process.env.GCLOUD_PROJECT;
    if (!projectId) {
      const errorMsg = 'Error: GCLOUD_PROJECT no está definido en el entorno.';
      logger.error(errorMsg);
      res.status(500).send(errorMsg);
      return;
    }

    // Extraer parámetros de consulta para búsqueda y paginación.
    const { q, pageSize, pageToken } = req.query;
    const queryText = typeof q === 'string' ? q.trim() : '';
    const size = parseInt(pageSize as string, 10) || 20; // Por defecto, 20 resultados por página.
    const parent = `projects/${projectId}`;

    try {
      const uid = await getAuthenticatedUid(req); // Obtenemos el UID del usuario autenticado.
      const { protos } = await import('@google-cloud/talent');
      const client = getTalentClient();

      // Construir la consulta de trabajo. Si no hay texto de búsqueda, se omitirá el campo 'query',
      // lo que hará que CTS devuelva todos los trabajos.
      const jobQuery: protos.google.cloud.talent.v4.IJobQuery = {};
      if (queryText) {
        jobQuery.query = queryText;
      }

      const request = {
        parent: parent,
        requestMetadata: {
          // Usamos el UID del usuario para personalizar los resultados.
          userId: uid || `anonymous-session-${Date.now()}`,
          sessionId: `session-search-${Date.now()}`,
          domain: 'careers.chapatuchamba.com',
        },
        jobQuery: jobQuery,
        // Pedimos la vista completa para tener todos los datos necesarios para mostrar en la UI.
        jobView: protos.google.cloud.talent.v4.JobView.JOB_VIEW_FULL,
        pageSize: size,
        pageToken: typeof pageToken === 'string' ? pageToken : undefined,
      };

      logger.info('Enviando solicitud de búsqueda a Talent Solution:', { query: queryText, pageSize: size, pageToken });
      const [response] = await client.searchJobs(request);

      // La respuesta de la API incluye los trabajos, el total estimado y un token para la siguiente página.
      logger.info(`Búsqueda exitosa. Se encontraron ${response.matchingJobs?.length || 0} trabajos.`);
      res.status(200).json(response);
    } catch (error: unknown) {
      logger.error('Error en la búsqueda de trabajos con CTS API:', error);
      if (typeof error === 'object' && error !== null && 'code' in error && (error as { code: unknown }).code === 7) {
        res
          .status(500)
          .send(
            'Error de Permiso: Asegúrate de que la API Cloud Talent Solution esté habilitada y que la cuenta de servicio tenga los roles correctos (ej. "Cloud Talent Solution Job Seeker").'
          );
      } else {
        res
          .status(500)
          .json({ message: 'Ocurrió un error al conectar con la API.', errorDetails: error });
      }
    }
  });
});
