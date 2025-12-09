import { Resend } from 'resend';
import { JobServiceClient } from '@google-cloud/talent';
import { logger } from 'firebase-functions';

let resendClient: Resend | null = null;
let talentClient: JobServiceClient | null = null;

/**
 * Inicializa los clientes de API para pre-calentar las conexiones.
 * Está diseñado para ser llamado por el hook onInit.
 */
const initializeClients = () => {
  logger.info('[CLIENTS] Pre-warming API clients...');
  getTalentClient();
  getResendClient();
};

export default initializeClients;

export function getResendClient(): Resend | null {
  if (!resendClient) {
    logger.info('[CLIENTS] Initializing Resend client...');
    const resendApiKey = process.env.RESEND_API_KEY;
    if (resendApiKey) {
      resendClient = new Resend(resendApiKey);
      logger.info('[CLIENTS] Resend client initialized.');
    } else {
      logger.warn('[CLIENTS] RESEND_API_KEY not set. Resend client not initialized.');
    }
  }
  return resendClient;
}

export function getTalentClient(): JobServiceClient {
  if (!talentClient) {
    logger.info('[CLIENTS] Initializing Google Talent Solution client...');
    talentClient = new JobServiceClient();
    logger.info('[CLIENTS] Google Talent Solution client initialized.');
  }
  return talentClient;
}
