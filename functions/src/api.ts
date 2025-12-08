/**
 * Contiene todos los endpoints de la API que la aplicación web consumirá.
 */
import { HttpsOptions, onRequest } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions';
import { runProcessAndSendJobNotifications } from './notifications/email';
import { getTalentClient, runJobValidator } from './jobs';
import { protos } from '@google-cloud/talent';
import * as admin from 'firebase-admin';

const db = admin.firestore();

const corsOptions: HttpsOptions = { cors: true }; // o a tu dominio: ["https://tu-dominio.com"]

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
 * Middleware para verificar la autenticación del usuario a través del token de Firebase.
 * @returns El UID del usuario si está autenticado, o null si no.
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
  } catch (error) {
    return null;
  }
};
/**
 * Endpoint para buscar trabajos usando la API de Cloud Talent Solution.
 * Recibe un query de búsqueda en el cuerpo de la petición.
 */
export const searchJobs = onRequest(corsOptions, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).send('Method Not Allowed');
    return;
  }

  const { query } = req.body;

  if (!query || typeof query !== 'string') {
    res.status(400).json({ error: 'El parámetro "query" es requerido y debe ser un string.' });
    return;
  }

  const projectId = process.env.GCLOUD_PROJECT;
  if (!projectId) {
    logger.error('GCLOUD_PROJECT no está definido.');
    res.status(500).json({ error: 'Error de configuración del servidor.' });
    return;
  }
  const parent = `projects/${projectId}`;

  try {
    // Obtenemos el UID del usuario si está autenticado
    const uid = await getAuthenticatedUid(req);

    const client = getTalentClient();

    const request = {
      parent: parent,
      requestMetadata: {
        userId: uid || `anonymous-session-${Date.now()}`, // Usamos el UID real o uno de sesión anónima
        sessionId: `session-${Date.now()}`,
        domain: 'careers.chapatuchamba.com',
      },
      jobQuery: {
        query: query,
      },
      jobView: protos.google.cloud.talent.v4.JobView.JOB_VIEW_FULL,
      pageSize: 20,
    };

    const [response] = await client.searchJobs(request);

    // Mapeamos la respuesta de CTS al formato que espera el frontend.
    // Es buena idea crear una función reutilizable para este mapeo.
    const jobs = (response.matchingJobs || [])
      .map((matchingJob) => {
        const job = matchingJob.job;
        if (!job?.requisitionId || !job.applicationInfo?.uris?.[0]) {
          return null;
        }
        return {
          id: job.requisitionId,
          title: job.title || 'Sin Título',
          company: job.companyDisplayName || 'Empresa Desconocida',
          location: job.addresses?.[0] || 'Ubicación no especificada',
          description: job.description || '',
          jobUrl: job.applicationInfo.uris[0],
          postedAt: job.postingPublishTime,
          salary: parseCompensation(job.compensationInfo),
        };
      })
      .filter(Boolean);

    res.status(200).json({ jobs });
  } catch (error: any) {
    logger.error('Error en la API searchJobs:', error);
    res.status(500).json({ error: 'Ocurrió un error al buscar los trabajos.' });
  }
});

/**
 * Guarda una oferta de trabajo para el usuario autenticado.
 */
export const saveJob = onRequest(corsOptions, async (req, res) => {
  const uid = await getAuthenticatedUid(req);
  if (!uid) {
    res.status(401).send('Unauthorized');
    return;
  }

  const { jobId } = req.body;
  if (!jobId || typeof jobId !== 'string') {
    res.status(400).json({ error: 'El parámetro "jobId" es requerido.' });
    return;
  }

  try {
    const savedJobRef = db.collection('users').doc(uid).collection('saved_jobs').doc(jobId);
    await savedJobRef.set({
      jobId: jobId,
      savedAt: admin.firestore.Timestamp.now(),
    });
    res.status(200).json({ message: 'Trabajo guardado exitosamente.' });
  } catch (error) {
    logger.error(`Error al guardar el trabajo ${jobId} para el usuario ${uid}:`, error);
    res.status(500).json({ error: 'No se pudo guardar el trabajo.' });
  }
});

/**
 * Elimina una oferta de trabajo de la lista de guardados del usuario.
 */
export const unsaveJob = onRequest(corsOptions, async (req, res) => {
  const uid = await getAuthenticatedUid(req);
  if (!uid) {
    res.status(401).send('Unauthorized');
    return;
  }

  const { jobId } = req.body;
  if (!jobId || typeof jobId !== 'string') {
    res.status(400).json({ error: 'El parámetro "jobId" es requerido.' });
    return;
  }

  try {
    const savedJobRef = db.collection('users').doc(uid).collection('saved_jobs').doc(jobId);
    await savedJobRef.delete();
    res.status(200).json({ message: 'Trabajo eliminado de guardados.' });
  } catch (error) {
    logger.error(`Error al eliminar el trabajo ${jobId} para el usuario ${uid}:`, error);
    res.status(500).json({ error: 'No se pudo eliminar el trabajo.' });
  }
});

/**
 * Obtiene los IDs de todos los trabajos guardados por el usuario autenticado.
 */
export const getSavedJobs = onRequest(corsOptions, async (req, res) => {
  const uid = await getAuthenticatedUid(req);
  if (!uid) {
    res.status(401).send('Unauthorized');
    return;
  }

  try {
    const snapshot = await db.collection('users').doc(uid).collection('saved_jobs').get();
    const savedJobIds = snapshot.docs.map((doc) => doc.id);
    res.status(200).json({ savedJobIds });
  } catch (error) {
    logger.error(`Error al obtener trabajos guardados para el usuario ${uid}:`, error);
    res.status(500).json({ error: 'No se pudieron obtener los trabajos guardados.' });
  }
});

/**
 * Endpoint para que la app cliente solicite una validación de la base de datos.
 * Se ejecuta de forma asíncrona para no bloquear la respuesta al cliente.
 */
export const requestJobValidation = onRequest(corsOptions, async (req, res) => {
  // Se requiere autenticación para evitar abusos.
  const uid = await getAuthenticatedUid(req);
  if (!uid) {
    res.status(401).send('Unauthorized');
    return;
  }

  // No esperamos (await) a que termine. La función se ejecutará en segundo plano.
  runJobValidator().catch((err) => {
    logger.error('Error en la ejecución de requestJobValidation:', err);
  });

  // Respondemos inmediatamente al cliente.
  res.status(202).json({
    message:
      'La validación de la base de datos ha sido iniciada. El proceso se ejecutará en segundo plano.',
  });
});

/**
 * Endpoint para que la app cliente solicite un envío de notificaciones de prueba.
 * Se ejecuta de forma asíncrona para no bloquear la respuesta al cliente.
 */
export const requestJobNotifications = onRequest(corsOptions, async (req, res) => {
  // Se requiere autenticación para evitar abusos.
  const uid = await getAuthenticatedUid(req);
  if (!uid) {
    res.status(401).send('Unauthorized');
    return;
  }

  // Permitimos especificar la frecuencia para probar ambos casos, con 'daily' como default.
  const frequency = req.query.frequency === 'weekly' ? 'weekly' : 'daily';

  // No esperamos (await) a que termine. La función se ejecutará en segundo plano.
  runProcessAndSendJobNotifications(frequency).catch((err) => {
    logger.error(`Error en la ejecución de requestJobNotifications (${frequency}):`, err);
  });

  // Respondemos inmediatamente al cliente.
  res.status(202).json({
    message: `El envío de notificaciones '${frequency}' ha sido iniciado. El proceso se ejecutará en segundo plano.`,
  });
});
