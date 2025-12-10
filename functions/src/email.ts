import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import { defineSecret } from 'firebase-functions/params';
import { getResendClient } from './core/clients';

// --- Tipos de Datos ---
// Esta interfaz debe coincidir con la que se envía desde el frontend.
export interface JobListing {
  id: string;
  title: string;
  company: string;
  location: string;
  description?: string;
  jobUrl?: string;
  postedAt: Date;
  salary?: {
    min: number;
    max: number;
    currency: string;
  };
}

// --- Configuración y Secretos (Método Moderno) ---
// Define el parámetro para la clave de API de Resend.
// Configúralo con: firebase functions:secrets:set RESEND_API_KEY
const RESEND_API_KEY_SECRET = defineSecret('RESEND_API_KEY');
const SENDER_EMAIL = 'noreply@chapatuchamba.com'; // Reemplaza con tu dominio verificado en Resend
interface SendEmailData {
  userEmail: string;
  userName: string;
  jobs: JobListing[];
}

/**
 * Cloud Function (onCall) para ser invocada de forma segura desde el cliente.
 */
export const sendJobNotificationEmail = onCall<SendEmailData>(
  { secrets: [RESEND_API_KEY_SECRET] },
  async (request): Promise<{ success: boolean; messageId: string | undefined }> => {
    // 1. Obtener el cliente singleton de Resend
    const resend = getResendClient();

    // 2. Verificación de Autenticación
    if (!request.auth) {
      throw new HttpsError(
        'unauthenticated',
        'El usuario debe estar autenticado para enviar correos.'
      );
    }

    // 3. Validación de Datos de Entrada
    const { userEmail, userName, jobs } = request.data;
    if (!userEmail || !userName || !jobs) {
      throw new HttpsError(
        'invalid-argument',
        'Faltan datos para enviar el correo.'
      );
    }

    // 4. Lógica Principal: Envío de Correo
    try {
      // Generamos el contenido HTML dinámicamente
      const htmlContent = generateEmailHtml(jobs, userName);

      const { data: responseData, error } = await resend.emails.send({
        from: `ChapaTuChamba <${SENDER_EMAIL}>`,
        to: userEmail,
        subject: `🎯 Nuevas ofertas de trabajo para ${userName}`,
        html: htmlContent,
      });

      if (error) {
        logger.error('Error al enviar correo con Resend:', error);
        throw new HttpsError(
          'internal',
          'El servicio de correo no pudo procesar la solicitud.'
        );
      }

      return { success: true, messageId: responseData?.id };
    } catch (err: unknown) {
      logger.error('Error en la Cloud Function de envío de correo:', err);
      // Re-lanzar el error si ya es un HttpsError, sino, lanzar uno genérico.
      if (err instanceof HttpsError) {
        throw err;
      }
      throw new HttpsError(
        'internal',
        'Ocurrió un error inesperado al procesar el envío del correo.'
      );
    }
  }
);

// --- Funciones de Ayuda para Generar HTML (movidas desde el frontend) ---

function escapeHtml(text: string | undefined | null): string {
  if (!text) return '';
  const map: { [key: string]: string } = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };
  return text.replace(/[&<>"']/g, (m) => map[m]);
}

function daysAgo(date: Date): number {
  const now = new Date();
  // La fecha puede venir como un string desde el JSON de la función callable
  const pastDate = new Date(date);
  const diff = now.getTime() - pastDate.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

function generateEmailHtml(jobs: JobListing[], userName: string): string {
  const jobCards = jobs
    .slice(0, 10) // Máximo 10 ofertas por email
    .map(
      (job) => `
      <tr style="border-bottom: 1px solid #e5e7eb;">
        <td style="padding: 20px; text-align: left;">
          <h3 style="margin: 0 0 8px 0; color: #1f2937; font-size: 18px;">
            ${escapeHtml(job.title)}
          </h3>
          <p style="margin: 0 0 12px 0; color: #6b7280; font-size: 14px;">
            <strong>${escapeHtml(job.company)}</strong> • ${escapeHtml(job.location)}
          </p>
          <p style="margin: 0 0 12px 0; color: #4b5563; font-size: 13px; line-height: 1.6;">
            ${escapeHtml(job.description?.substring(0, 150) || 'Sin descripción')}...
          </p>
          <div style="display: flex; gap: 12px; margin: 12px 0 0 0; flex-wrap: wrap;">
            ${
              job.salary
                ? `
              <span style="background: #dbeafe; color: #1e40af; padding: 6px 12px; border-radius: 4px; font-size: 12px; font-weight: 600;">
                💰 $${Math.round(job.salary.min / 1000)}k - $${Math.round(
                    job.salary.max / 1000
                  )}k USD
              </span>
            `
                : ''
            }
            <span style="background: #e0e7ff; color: #4338ca; padding: 6px 12px; border-radius: 4px; font-size: 12px; font-weight: 600;">
              📅 Hace ${daysAgo(job.postedAt)} días
            </span>
          </div>
          <a href="${
            job.jobUrl
          }" style="display: inline-block; margin-top: 16px; background: #2563eb; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none; font-weight: 600; font-size: 14px;">
            Ver Oferta →
          </a>
        </td>
      </tr>
    `
    )
    .join('');

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin: 0; padding: 0; font-family: 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f9fafb;">
      <table style="width: 100%; max-width: 600px; margin: 0 auto; background-color: white; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
        <tr style="background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%);">
          <td style="padding: 30px; color: white; text-align: center;">
            <h1 style="margin: 0; font-size: 24px; font-weight: bold;">ChapaTuChamba</h1>
            <p style="margin: 8px 0 0 0; font-size: 14px; opacity: 0.9;">Oportunidades Laborales Personalizadas</p>
          </td>
        </tr>
        <tr>
          <td style="padding: 30px;">
            <h2 style="margin: 0 0 20px 0; color: #1f2937; font-size: 20px;">
              ¡Hola ${escapeHtml(userName)}! 👋
            </h2>
            <p style="margin: 0 0 20px 0; color: #4b5563; font-size: 14px; line-height: 1.6;">
              Encontramos <strong>${jobs.length}</strong> nueva${
    jobs.length !== 1 ? 's' : ''
  } oferta${jobs.length !== 1 ? 's' : ''} que coinciden con tus preferencias.
            </p>
            <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
              ${jobCards}
            </table>
          </td>
        </tr>
        <tr style="background-color: #f3f4f6;">
          <td style="padding: 20px; text-align: center; border-top: 1px solid #e5e7eb;">
            <p style="margin: 0; color: #6b7280; font-size: 12px;">
              © 2025 ChapaTuChamba. Todos los derechos reservados.
            </p>
            <p style="margin: 8px 0 0 0; color: #9ca3af; font-size: 11px;">
              <a href="#" style="color: #2563eb; text-decoration: none;">Preferencias de Email</a> • 
              <a href="#" style="color: #2563eb; text-decoration: none;">Desuscribirse</a>
            </p>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;
}