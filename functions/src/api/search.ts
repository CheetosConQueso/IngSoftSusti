// new path: functions/src/api/search.ts
// Comentario: Se ha extraído la lógica del endpoint de búsqueda de trabajos (Cloud Talent Solution)
// del antiguo 'index.ts' para aislar la lógica de la API.

import { onRequest } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions';
import * as admin from 'firebase-admin';
import * as cors from 'cors';
import { protos } from '@google-cloud/talent';
import { getTalentClient } from '../core/clients';

/**
 * Decodifica el token de autorización de una solicitud para obtener el UID del usuario.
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

const allowedOrigins = ['http://localhost:3000', 'http://192.168.133.79:3000'];
const corsHandler = cors.default({ origin: allowedOrigins });

/**
 * Endpoint HTTP para buscar trabajos en Cloud Talent Solution.
 */
export const searchJobs = onRequest({ memory: '512MiB' }, async (req, res) => {
  corsHandler(req, res, async () => {
    logger.info('Iniciando búsqueda de trabajos en CTS API...');
    const projectId = process.env.GCLOUD_PROJECT;
    if (!projectId) {
      const errorMsg = 'Error: GCLOUD_PROJECT no está definido en el entorno.';
      logger.error(errorMsg);
      res.status(500).send(errorMsg);
      return;
    }

    const { q, pageSize, pageToken } = req.query;
    const queryText = typeof q === 'string' ? q.trim() : '';
    const size = parseInt(pageSize as string, 10) || 20;
    const parent = `projects/${projectId}`;

    try {
      const uid = await getAuthenticatedUid(req);
      const client = getTalentClient();

      const jobQuery: protos.google.cloud.talent.v4.IJobQuery = {};
      if (queryText) {
        jobQuery.query = queryText;
      }

      const request = {
        parent: parent,
        requestMetadata: {
          userId: uid || `anonymous-session-${Date.now()}`,
          sessionId: `session-search-${Date.now()}`,
          domain: 'careers.chapatuchamba.com',
        },
        jobQuery: jobQuery,
        jobView: protos.google.cloud.talent.v4.JobView.JOB_VIEW_FULL,
        pageSize: size,
        pageToken: typeof pageToken === 'string' ? pageToken : undefined,
      };

      logger.info('Enviando solicitud de búsqueda a Talent Solution:', {
        query: queryText,
        pageSize: size,
        pageToken,
      });
      const [response] = await client.searchJobs(request);

      logger.info(
        `Búsqueda exitosa. Se encontraron ${response.matchingJobs?.length || 0} trabajos.`
      );

      const processedJobs = response.matchingJobs?.map((matchingJob) => {
        const job = { ...matchingJob.job };
        if (job.postingPublishTime) {
          const ts = job.postingPublishTime;
          const date = new Date(Number(ts.seconds) * 1000 + (ts.nanos ?? 0) / 1e6);
          (job as Record<string, unknown>).postingPublishTime = date.toISOString();
        }
        return { ...matchingJob, job };
      });

      const processedResponse = { ...response, matchingJobs: processedJobs };
      res.status(200).json(processedResponse);
    } catch (error: unknown) {
      logger.error('Error en la búsqueda de trabajos con CTS API:', error);
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code: unknown }).code === 7
      ) {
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
