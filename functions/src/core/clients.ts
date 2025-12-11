import { Resend } from 'resend';
import { JobServiceClient } from '@google-cloud/talent';
import { logger } from 'firebase-functions';
import { defineSecret } from 'firebase-functions/params';

const RESEND_API_KEY_SECRET = defineSecret('RESEND_API_KEY');

let resendClient: Resend | undefined;
let talentClient: JobServiceClient | undefined;

export function getResendClient(): Resend {
  if (!resendClient) {
    logger.info('[CLIENTS] Initializing Resend client...');
    const resendApiKey = RESEND_API_KEY_SECRET.value();
    if (resendApiKey) {
      resendClient = new Resend(resendApiKey);
      logger.info('[CLIENTS] Resend client initialized.');
    } else {
      logger.error(
        '[CLIENTS] RESEND_API_KEY secret not available. Resend client cannot be initialized.'
      );
      throw new Error('RESEND_API_KEY secret is not configured or available.');
    }
  }

  if (!resendClient) {
    throw new Error('Resend client is not available after initialization attempt.');
  }

  return resendClient;
}

export function getTalentClient(): JobServiceClient {
  if (!talentClient) {
    logger.info('[CLIENTS] Initializing Google Talent Solution client...');
    try {
      talentClient = new JobServiceClient();
      logger.info('[CLIENTS] Google Talent Solution client initialized.');
    } catch (error) {
      logger.error('[CLIENTS] Error initializing Google Talent Solution client:', error);
      throw new Error('Failed to initialize Google Talent Solution client.'); // Lanzar un error para indicar un fallo crítico
    }
  }

  if (!talentClient) {
    // This state should not be reachable if the above logic is sound, but it satisfies the type checker
    // and guards against unforeseen race conditions or logic errors.
    throw new Error('Talent client is not available after initialization attempt.');
  }

  return talentClient;
}
