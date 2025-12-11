// old path: functions/src/api/validator.ts
// new path: functions/src/jobs/validator.ts
// Comentario: Se ha movido la lógica del validador de trabajos a la carpeta de dominio 'jobs'.

import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onMessagePublished } from 'firebase-functions/v2/pubsub';
import { logger } from 'firebase-functions';
import * as admin from 'firebase-admin';
import { db } from '../core/firebase';
import { JobListing } from '../utils/types';

const DAILY_MIDNIGHT_SCHEDULE = '0 0 * * *';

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
