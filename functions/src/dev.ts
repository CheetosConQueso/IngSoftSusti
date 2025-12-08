import { onRequest } from "firebase-functions/v2/https";
import { logger } from "firebase-functions";

// Importar la lógica de los trabajos que queremos ejecutar manualmente
import {
  runJobAggregator,
  runJobValidator,
  runRecommendationEngine,
} from "./jobs";
import {
  runProcessAndSendJobNotifications,
  runCleanExpiredJobs,
} from "./notifications/email";

/**
 * Un endpoint HTTP para disparar manualmente los trabajos de backend durante el desarrollo.
 * Útil para no gastar cuota de funciones programadas.
 *
 * Uso:
 * /triggerJobs?job=aggregator
 * /triggerJobs?job=validator
 * /triggerJobs?job=recommender
 * /triggerJobs?job=emailDaily
 * /triggerJobs?job=cleanup
 * /triggerJobs?job=all
 */
export const triggerJobs = onRequest({ cors: true }, async (req, res) => {
  const jobToRun = req.query.job as string;
  logger.info(`Petición manual para ejecutar el trabajo: ${jobToRun}`);

  // --- Verificación de Seguridad ---
  const secret = req.headers['x-trigger-secret'] || req.query.secret;
  if (secret !== process.env.DEV_TRIGGER_SECRET) {
    logger.warn(`Intento de ejecución no autorizado para el trabajo: ${jobToRun}`);
    res.status(403).send("Error: No autorizado.");
    return;
  }

  try {
    switch (jobToRun) {
      case "aggregator":
        await runJobAggregator();
        res.status(200).send(`OK: jobAggregator ejecutado.`);
        break;
      case "validator":
        await runJobValidator();
        res.status(200).send(`OK: jobValidator ejecutado.`);
        break;
      case "recommender":
        await runRecommendationEngine();
        res.status(200).send(`OK: recommendationEngine ejecutado.`);
        break;
      case "emailDaily":
        await runProcessAndSendJobNotifications('daily');
        res.status(200).send(`OK: Notificaciones diarias ejecutadas.`);
        break;
      case "cleanup":
        await runCleanExpiredJobs();
        res.status(200).send(`OK: Limpieza de trabajos ejecutada.`);
        break;
      case "all":
        // Ejecutar los trabajos principales en paralelo para mayor eficiencia
        await Promise.all([
          runJobAggregator(),
          runJobValidator(),
          runRecommendationEngine(),
        ]);
        res.status(200).send(`OK: Todos los trabajos principales ejecutados.`);
        break;
      default:
        logger.warn("Parámetro 'job' no válido o no proporcionado.");
        res.status(400).send("Error: Proporciona un parámetro 'job' válido (aggregator, validator, recommender, emailDaily, cleanup, all).");
        break;
    }
  } catch (error) {
    logger.error(`Error al ejecutar el trabajo manual '${jobToRun}':`, error);
    res.status(500).send(`Error interno al ejecutar el trabajo: ${jobToRun}`);
  }
});