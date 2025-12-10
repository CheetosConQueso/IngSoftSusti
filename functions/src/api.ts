import express, { Request, Response } from 'express';
import cors from 'cors';
import { onRequest } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions';
import { getTalentClient } from './core/clients';
import { PubSub } from '@google-cloud/pubsub';
import * as admin from 'firebase-admin';
import { db } from './core/firebase';
import { requireAdmin } from './auth';
import { parseCompensation } from './utils';

const pubsub = new PubSub();

const allowedOrigins = ['http://localhost:3000', 'http://192.168.133.79:3000'];

const app = express();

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

app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

app.post('/searchJobs', async (req: Request, res: Response) => {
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
    const uid = await getAuthenticatedUid(req);
    const { protos } = await import('@google-cloud/talent');

    const client = getTalentClient();

    const request = {
      parent: parent,
      requestMetadata: {
        userId: uid || `anonymous-session-${Date.now()}`,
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

    const jobPromises = (response.matchingJobs || []).map(async (matchingJob) => {
      const job = matchingJob.job;
      if (!job?.requisitionId || !job.applicationInfo?.uris?.[0]) {
        return null;
      }
      const salary = await parseCompensation(job.compensationInfo);
      return {
        id: job.requisitionId,
        title: job.title || 'Sin Título',
        company: job.companyDisplayName || 'Empresa Desconocida',
        location: job.addresses?.[0] || 'Ubicación no especificada',
        description: job.description || '',
        jobUrl: job.applicationInfo.uris[0],
        postedAt: job.postingPublishTime,
        salary: salary,
      };
    });

    const resolvedJobs = await Promise.all(jobPromises);
    const jobs = resolvedJobs.filter(
      (job): job is NonNullable<typeof job> => job !== null
    );

    res.status(200).json({ jobs });
  } catch (error: unknown) {
    logger.error('Error en la API searchJobs:', error);
    res.status(500).json({ error: 'Ocurrió un error al buscar los trabajos.' });
  }
});

app.post('/saveJob', async (req: Request, res: Response) => {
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
  } catch (error: unknown) {
    logger.error(`Error al guardar el trabajo ${jobId} para el usuario ${uid}:`, error);
    res.status(500).json({ error: 'No se pudo guardar el trabajo.' });
  }
});

app.post('/unsaveJob', async (req: Request, res: Response) => {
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
  } catch (error: unknown) {
    logger.error(`Error al eliminar el trabajo ${jobId} para el usuario ${uid}:`, error);
    res.status(500).json({ error: 'No se pudo eliminar el trabajo.' });
  }
});

app.get('/getSavedJobs', async (req: Request, res: Response) => {
  const uid = await getAuthenticatedUid(req);
  if (!uid) {
    res.status(401).send('Unauthorized');
    return;
  }

  try {
    const snapshot = await db.collection('users').doc(uid).collection('saved_jobs').get();
    const savedJobIds = snapshot.docs.map((doc) => doc.id);
    res.status(200).json({ savedJobIds });
  } catch (error: unknown) {
    logger.error(`Error al obtener trabajos guardados para el usuario ${uid}:`, error);
    res.status(500).json({ error: 'No se pudieron obtener los trabajos guardados.' });
  }
});

app.post('/requestJobValidation', async (req: Request, res: Response) => {
  const uid = await getAuthenticatedUid(req);
  if (!uid) {
    res.status(401).send('Unauthorized');
    return;
  }

  pubsub
    .topic('trigger-job-validation')
    .publishMessage({ json: { triggeredBy: uid } })
    .catch((err) => {
      logger.error('Error al publicar mensaje para requestJobValidation:', err);
    });

  res.status(202).json({
    message:
      'La validación de la base de datos ha sido iniciada. El proceso se ejecutará en segundo plano.',
  });
});

app.post('/requestJobNotifications', async (req: Request, res: Response) => {
  const uid = await getAuthenticatedUid(req);
  if (!uid) {
    res.status(401).send('Unauthorized');
    return;
  }

  const frequency = req.query.frequency === 'weekly' ? 'weekly' : 'daily';

  const message = { json: { frequency, triggeredBy: uid } };
  pubsub
    .topic('trigger-job-notifications')
    .publishMessage(message)
    .catch((err) => {
      logger.error(`Error al publicar mensaje para requestJobNotifications (${frequency}):`, err);
    });

  res.status(202).json({
    message: `El envío de notificaciones '${frequency}' ha sido iniciado. El proceso se ejecutará en segundo plano.`,
  });
});

app.get('/admin/users', requireAdmin, async (req: Request, res: Response) => {
  const maxResults = 100;
  const pageToken = req.query.nextPageToken as string | undefined;
  try {
    const userRecords = await admin.auth().listUsers(maxResults, pageToken);
    res.status(200).json({
      users: userRecords.users.map((u) => ({
        uid: u.uid,
        email: u.email,
        displayName: u.displayName,
        disabled: u.disabled,
        customClaims: u.customClaims,
        metadata: u.metadata,
      })),
      nextPageToken: userRecords.pageToken,
    });
  } catch (error: unknown) {
    logger.error('Error listing users:', error);
    res.status(500).send('Error fetching user list.');
  }
});

app.get('/admin/jobs', requireAdmin, async (req: Request, res: Response) => {
  const { status = 'active', limit = 50 } = req.query;
  try {
    const jobsSnapshot = await db
      .collection('jobs')
      .where('status', '==', status)
      .limit(Number(limit))
      .get();
    const jobs = jobsSnapshot.docs.map((doc) => doc.data());
    res.status(200).json({ jobs });
  } catch (error: unknown) {
    logger.error(`Error listing jobs with status ${status}:`, error);
    res.status(500).send('Error fetching job list.');
  }
});

app.post('/admin/updateJobStatus', requireAdmin, async (req: Request, res: Response) => {
  const { jobId, status } = req.body;
  if (!jobId || !['active', 'archived'].includes(status)) {
    res.status(400).send('Missing or invalid "jobId" or "status".');
    return;
  }
  const jobRef = db.collection('jobs').doc(jobId);
  await jobRef.update({
    status: status,
    lastAdminUpdate: admin.firestore.FieldValue.serverTimestamp(),
  });
  res.status(200).json({ message: `Job ${jobId} status updated to ${status}.` });
});

export const api = onRequest({ memory: '512MiB' }, app);
