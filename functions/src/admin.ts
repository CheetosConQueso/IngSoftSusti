/**
 * Contiene todos los endpoints de la API de Administración.
 * Todas las rutas aquí deben estar protegidas por el middleware `requireAdmin`.
 */

import { onRequest } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions';
import * as admin from 'firebase-admin';
import { requireAdmin } from './auth'; // Middleware de autorización

const db = admin.firestore();

/**
 * Obtiene una lista paginada de todos los usuarios de Firebase.
 * Solo para administradores.
 */
export const listUsers = onRequest({ cors: true }, async (req, res) => {
  await requireAdmin(req, res, async () => {
    const maxResults = 100; // Máximo por página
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
    } catch (error) {
      logger.error('Error listing users:', error);
      res.status(500).send('Error fetching user list.');
    }
  });
});

/**
 * Obtiene una lista paginada de todos los trabajos en Firestore.
 * Permite filtrar por estado (ej. 'active', 'archived').
 * Solo para administradores.
 */
export const listJobs = onRequest({ cors: true }, async (req, res) => {
  await requireAdmin(req, res, async () => {
    const { status = 'active', limit = 50 } = req.query;
    try {
      const jobsSnapshot = await db
        .collection('jobs')
        .where('status', '==', status)
        .limit(Number(limit))
        .get();
      const jobs = jobsSnapshot.docs.map((doc) => doc.data());
      res.status(200).json({ jobs });
    } catch (error) {
      logger.error(`Error listing jobs with status ${status}:`, error);
      res.status(500).send('Error fetching job list.');
    }
  });
});

/**
 * Actualiza el estado de un trabajo (ej. para archivarlo o reactivarlo).
 * Solo para administradores.
 */
export const updateJobStatus = onRequest({ cors: true }, async (req, res) => {
  await requireAdmin(req, res, async () => {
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
});
