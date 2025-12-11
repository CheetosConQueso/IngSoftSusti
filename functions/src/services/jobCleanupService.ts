/**
 * Servicio para la limpieza periódica de la base de datos.
 */

import * as admin from 'firebase-admin';
import * as functions from 'firebase-functions';
import { db } from '../core/firebase';

const BATCH_SIZE = 400; // Firestore permite hasta 500 operaciones por batch

export class JobCleanupService {
  /**
   * Elimina trabajos de la colección 'jobs_clean' que han expirado.
   * Un trabajo se considera expirado si su 'expiryDate' es anterior a la fecha actual
   * o si fue validado hace más de 30 días y no tiene fecha de expiración.
   */
  static async deleteExpiredJobs(): Promise<{ deletedCount: number }> {
    const now = admin.firestore.Timestamp.now();
    const thirtyDaysAgo = admin.firestore.Timestamp.fromMillis(
      now.toMillis() - 30 * 24 * 60 * 60 * 1000
    );

    // Query para trabajos con fecha de expiración pasada
    const expiredByDateQuery = db.collection('jobs_clean').where('expiryDate', '<', now);

    // Query para trabajos antiguos sin fecha de expiración
    const oldJobsQuery = db
      .collection('jobs_clean')
      .where('expiryDate', '==', null)
      .where('validatedAt', '<', thirtyDaysAgo);

    const [expiredSnapshot, oldJobsSnapshot] = await Promise.all([
      expiredByDateQuery.get(),
      oldJobsQuery.get(),
    ]);

    const jobsToDelete = [...expiredSnapshot.docs, ...oldJobsSnapshot.docs];

    if (jobsToDelete.length === 0) {
      functions.logger.info('[CLEANUP] No expired jobs to delete.');
      return { deletedCount: 0 };
    }

    // Usar lotes (batches) para eliminar eficientemente
    let deletedCount = 0;
    for (let i = 0; i < jobsToDelete.length; i += BATCH_SIZE) {
      const batch = db.batch();
      const chunk = jobsToDelete.slice(i, i + BATCH_SIZE);
      chunk.forEach((doc) => {
        batch.delete(doc.ref);
      });
      await batch.commit();
      deletedCount += chunk.length;
      functions.logger.info(`[CLEANUP] Deleted a batch of ${chunk.length} jobs.`);
    }

    functions.logger.info(`[CLEANUP] Total expired jobs deleted: ${deletedCount}`);
    return { deletedCount };
  }
}
