import { logger } from 'firebase-functions';
import { defineSecret } from 'firebase-functions/params';
import type { Resend } from 'resend';
import type { JobServiceClient } from '@google-cloud/talent';

let resendClient: Resend | null = null;
let talentClient: JobServiceClient | null = null;

const RESEND_API_KEY = defineSecret('RESEND_API_KEY');

/**
 * Obtiene una instancia singleton del cliente de Resend.
 * La inicialización es diferida (lazy) y se realiza solo una vez.
 * @returns Una promesa que resuelve a una instancia de Resend o null si la API key no está configurada.
 */
export async function getResendClient(): Promise<Resend | null> {
  if (!resendClient) {
    const resendApiKey = RESEND_API_KEY.value();
    if (!resendApiKey) { logger.warn('El secreto RESEND_API_KEY no está disponible.'); return null; }
    // Importación dinámica para evitar la carga durante el despliegue
    const { Resend: ResendConstructor } = await import('resend');
    resendClient = new ResendConstructor(resendApiKey);
    logger.info('Cliente de Resend inicializado.');
  }
  return resendClient;
}

/**
 * Obtiene una instancia singleton del cliente de Google Cloud Talent Solution.
 * La inicialización es diferida (lazy) y se realiza solo una vez.
 * @returns Una promesa que resuelve a una instancia de JobServiceClient.
 */
export async function getTalentClient(): Promise<JobServiceClient> {
  if (!talentClient) {
    // Importación dinámica para evitar la carga durante el despliegue
    const { JobServiceClient: TalentServiceClient } = await import('@google-cloud/talent');
    talentClient = new TalentServiceClient();
    logger.info('Cliente de Google Cloud Talent Solution inicializado.');
  }
  return talentClient;
}