import { Resend } from 'resend';
import { JobServiceClient } from '@google-cloud/talent';

let resendClient: Resend | null = null;
let talentClient: JobServiceClient | null = null;

export function getResendClient(): Resend | null {
  if (!resendClient) {
    const resendApiKey = process.env.RESEND_API_KEY;
    if (resendApiKey) {
      resendClient = new Resend(resendApiKey);
    }
  }
  return resendClient;
}

export function getTalentClient(): JobServiceClient {
  if (!talentClient) {
    talentClient = new JobServiceClient();
  }
  return talentClient;
}
