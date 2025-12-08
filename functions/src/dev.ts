/**
 * Contiene funciones para desarrollo y pruebas, como 'triggers' manuales
 * y funciones para poblar la base de datos (seeding).
 */

import { onRequest } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions';
import * as admin from 'firebase-admin';
import { runJobAggregator, runJobValidator, runRecommendationEngine } from './jobs';
import { runProcessAndSendJobNotifications, runCleanExpiredJobs } from './notifications/email';

const db = admin.firestore();

/**
 * Endpoint para ejecutar manualmente los trabajos programados.
 * Útil para depuración sin esperar a la ejecución programada.
 * Uso: /triggerJobs?job=aggregator
 */
export const triggerJobs = onRequest({ memory: '512MiB' }, async (req, res) => {
  const jobName = req.query.job;
  logger.info(`Manual trigger request for job: ${jobName}`);

  try {
    switch (jobName) {
      case 'aggregator':
        await runJobAggregator();
        res.status(200).send('Job Aggregator finished.');
        break;
      case 'validator':
        await runJobValidator();
        res.status(200).send('Job Validator finished.');
        break;
      case 'recommendations':
        await runRecommendationEngine();
        res.status(200).send('Recommendation Engine finished.');
        break;
      case 'notifications-daily':
        await runProcessAndSendJobNotifications('daily');
        res.status(200).send('Daily Notifications finished.');
        break;
      case 'cleanup':
        await runCleanExpiredJobs();
        res.status(200).send('Cleanup finished.');
        break;
      default:
        res
          .status(400)
          .send(
            'Invalid job name. Use ?job=[aggregator|validator|recommendations|notifications-daily|cleanup]'
          );
        break;
    }
  } catch (error) {
    logger.error(`Error running job ${jobName}:`, error);
    res.status(500).send(`Failed to run job: ${jobName}`);
  }
});
