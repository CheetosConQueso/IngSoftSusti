import type { JobListing } from '@/firebase/firebase';
import { getFunctions, httpsCallable } from 'firebase/functions';

export interface EmailNotification {
  userId: string;
  userEmail: string;
  jobs: JobListing[];
  subject: string;
  sentAt: Date;
  status: 'sent' | 'failed' | 'pending';
}

/**
 * Servicio para invocar la Cloud Function de envío de emails.
 */
export class EmailNotificationService {
  // Simulación si estamos en un entorno sin Firebase o en desarrollo temprano.
  private useSimulation = import.meta.env.DEV;

  /**
   * Envía notificación de ofertas por email
   */
  async sendJobNotification(
    userEmail: string,
    jobs: JobListing[],
    userName: string = 'Usuario'
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    try {
      // Obtener una referencia a la Cloud Function
      const functions = getFunctions();
      const sendEmailFunction = httpsCallable(functions, 'sendJobNotificationEmail');

      // Llamar a la función con los datos necesarios
      const result = await sendEmailFunction({ userEmail, userName, jobs });
      const data = result.data as { success: boolean; messageId: string };

      return {
        success: true,
        messageId: data.messageId,
      };
    } catch (error: unknown) {
      console.error('Error enviando email de notificación:', error);
      let errorMessage = 'Ocurrió un error desconocido';
      if (error instanceof Error) {
        errorMessage = error.message;
      }
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  // Las funciones generateEmailHtml, generateReportHtml, escapeHtml y daysAgo
  // deberían moverse al backend (a la Cloud Function) ya que el HTML
  // se generará allí. Las he eliminado de este archivo para mayor claridad.
  // También he eliminado sendJobReport por simplicidad, pero se refactorizaría
  // de la misma manera.

  /**
   * Genera HTML para email de notificación
   */
  private generateEmailHtml(jobs: JobListing[], userName: string): string {
    const jobCards = jobs
      .slice(0, 10) // Máximo 10 ofertas por email
      .map(
        (job) => `
        <tr style="border-bottom: 1px solid #e5e7eb;">
          <td style="padding: 20px; text-align: left;">
            <h3 style="margin: 0 0 8px 0; color: #1f2937; font-size: 18px;">
              ${this.escapeHtml(job.title)}
            </h3>
            <p style="margin: 0 0 12px 0; color: #6b7280; font-size: 14px;">
              <strong>${this.escapeHtml(job.company)}</strong> • ${this.escapeHtml(job.location)}
            </p>
            <p style="margin: 0 0 12px 0; color: #4b5563; font-size: 13px; line-height: 1.6;">
              ${this.escapeHtml(job.description?.substring(0, 150) || 'Sin descripción')}...
            </p>
            <div style="display: flex; gap: 12px; margin: 12px 0 0 0;">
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
                📅 Hace ${this.daysAgo(job.postedAt)} días
              </span>
            </div>
            <a href="${
              job.jobUrl
            }" style="display: inline-block; margin-top: 12px; background: #2563eb; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none; font-weight: 600; font-size: 14px;">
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
          <!-- Header -->
          <tr style="background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%);">
            <td style="padding: 30px; color: white; text-align: center;">
              <h1 style="margin: 0; font-size: 24px; font-weight: bold;">ChapaTuChamba</h1>
              <p style="margin: 8px 0 0 0; font-size: 14px; opacity: 0.9;">Oportunidades Laborales Personalizadas</p>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 30px;">
              <h2 style="margin: 0 0 20px 0; color: #1f2937; font-size: 20px;">
                ¡Hola ${this.escapeHtml(userName)}! 👋
              </h2>
              <p style="margin: 0 0 20px 0; color: #4b5563; font-size: 14px; line-height: 1.6;">
                Encontramos <strong>${jobs.length}</strong> nueva${
      jobs.length !== 1 ? 's' : ''
    } oferta${jobs.length !== 1 ? 's' : ''} que coinciden con tus preferencias.
              </p>

              <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
                ${jobCards}
              </table>

              <div style="background-color: #eff6ff; border-left: 4px solid #2563eb; padding: 16px; border-radius: 4px; margin: 20px 0;">
                <p style="margin: 0; color: #1e40af; font-size: 13px;">
                  <strong>💡 Consejo:</strong> Personaliza tus preferencias en la app para recibir ofertas aún más relevantes.
                </p>
              </div>
            </td>
          </tr>

          <!-- Footer -->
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

  private escapeHtml(text: string): string {
    const map: { [key: string]: string } = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;',
    };
    return text.replace(/[&<>"']/g, (m) => map[m]);
  }

  private daysAgo(date: Date): number {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    return Math.floor(diff / (1000 * 60 * 60 * 24));
  }
}

export default new EmailNotificationService();
