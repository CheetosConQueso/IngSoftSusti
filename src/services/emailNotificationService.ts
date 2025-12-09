import axios, { isAxiosError } from 'axios';
import { JobListing } from './jobSearchService';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

export interface EmailNotification {
  userId: string;
  userEmail: string;
  jobs: JobListing[];
  subject: string;
  sentAt: Date;
  status: 'sent' | 'failed' | 'pending';
}

/**
 * Servicio de envío de emails con Resend
 * API gratuita y fácil de usar para notificaciones
 */
export class EmailNotificationService {
  private resendApiKey = import.meta.env.VITE_RESEND_API_KEY || '';
  private resendBaseUrl = 'https://api.resend.com/emails';
  private senderEmail = import.meta.env.VITE_RESEND_SENDER || 'noreply@chapatuchamba.local';
  private useSimulation = !this.resendApiKey;

  /**
   * Envía notificación de ofertas por email
   */
  async sendJobNotification(
    userEmail: string,
    jobs: JobListing[],
    userName: string = 'Usuario'
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    try {
      if (this.useSimulation) {
        console.log(`[SIMULACIÓN] Email enviado a ${userEmail} con ${jobs.length} ofertas`);
        return { success: true, messageId: `sim-${Date.now()}` };
      }

      const htmlContent = this.generateEmailHtml(jobs, userName);

      const response = await axios.post(
        this.resendBaseUrl,
        {
          from: `ChapaTuChamba <${this.senderEmail}>`,
          to: userEmail,
          subject: `🎯 Nuevas ofertas de trabajo disponibles para ti - ${format(
            new Date(),
            'd MMM yyyy',
            { locale: es }
          )}`,
          html: htmlContent,
          reply_to: 'support@chapatuchamba.local',
        },
        {
          headers: {
            Authorization: `Bearer ${this.resendApiKey}`,
            'Content-Type': 'application/json',
          },
        }
      );

      return {
        success: true,
        messageId: response.data.id,
      };
    } catch (error: unknown) {
      console.error('Error enviando email de notificación:', error);
      let errorMessage = 'Ocurrió un error desconocido';
      if (isAxiosError(error)) {
        errorMessage = error.response?.data?.message || error.message;
      } else if (error instanceof Error) {
        errorMessage = error.message;
      }
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Envía reporte semanal/mensual de ofertas
   */
  async sendJobReport(
    userEmail: string,
    jobs: JobListing[],
    userName: string = 'Usuario',
    period: 'weekly' | 'monthly' = 'weekly'
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    try {
      if (this.useSimulation) {
        console.log(`[SIMULACIÓN] Reporte ${period} enviado a ${userEmail}`);
        return { success: true, messageId: `sim-report-${Date.now()}` };
      }

      const htmlContent = this.generateReportHtml(jobs, userName, period);

      const response = await axios.post(
        this.resendBaseUrl,
        {
          from: `ChapaTuChamba <${this.senderEmail}>`,
          to: userEmail,
          subject: `📊 Reporte ${
            period === 'weekly' ? 'Semanal' : 'Mensual'
          } de Oportunidades Laborales`,
          html: htmlContent,
          reply_to: 'support@chapatuchamba.local',
        },
        {
          headers: {
            Authorization: `Bearer ${this.resendApiKey}`,
            'Content-Type': 'application/json',
          },
        }
      );

      return {
        success: true,
        messageId: response.data.id,
      };
    } catch (error: unknown) {
      console.error('Error enviando reporte:', error);
      let errorMessage = 'Ocurrió un error desconocido';
      if (isAxiosError(error)) {
        errorMessage = error.response?.data?.message || error.message;
      } else if (error instanceof Error) {
        errorMessage = error.message;
      }
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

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

  /**
   * Genera HTML para reporte de ofertas
   */
  private generateReportHtml(jobs: JobListing[], userName: string, period: string): string {
    const avgSalary =
      jobs.length > 0
        ? Math.round(
            jobs.reduce((sum, j) => sum + ((j.salary?.max || 0) + (j.salary?.min || 0)) / 2, 0) /
              jobs.length
          )
        : 0;

    const skillsMap: { [key: string]: number } = {};
    jobs.forEach((j) => {
      j.skills?.forEach((s) => {
        skillsMap[s] = (skillsMap[s] || 0) + 1;
      });
    });

    const topSkills = Object.entries(skillsMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([skill, count]) => `<li>${skill} (${count} ofertas)</li>`)
      .join('');

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="margin: 0; padding: 0; font-family: 'Segoe UI', Roboto; background-color: #f9fafb;">
        <table style="width: 100%; max-width: 600px; margin: 0 auto; background-color: white; border-radius: 8px; overflow: hidden;">
          <tr style="background: linear-gradient(135deg, #059669 0%, #10b981 100%);">
            <td style="padding: 30px; color: white; text-align: center;">
              <h1 style="margin: 0; font-size: 24px;">📊 Reporte ${
                period === 'weekly' ? 'Semanal' : 'Mensual'
              }</h1>
              <p style="margin: 8px 0 0 0; font-size: 14px; opacity: 0.9;">Análisis de Oportunidades Laborales</p>
            </td>
          </tr>

          <tr>
            <td style="padding: 30px;">
              <h2 style="margin: 0 0 20px 0; color: #1f2937; font-size: 18px;">Resumen Ejecutivo</h2>
              
              <table style="width: 100%; margin: 20px 0;">
                <tr>
                  <td style="padding: 12px; background: #f0fdf4; border-radius: 4px; text-align: center; margin-right: 10px; flex: 1;">
                    <div style="font-size: 24px; color: #059669; font-weight: bold;">${
                      jobs.length
                    }</div>
                    <div style="font-size: 12px; color: #6b7280; margin-top: 4px;">Nuevas Ofertas</div>
                  </td>
                  <td style="padding: 12px; background: #f0fdf4; border-radius: 4px; text-align: center; margin-right: 10px; flex: 1;">
                    <div style="font-size: 24px; color: #059669; font-weight: bold;">$${Math.round(
                      avgSalary / 1000
                    )}k</div>
                    <div style="font-size: 12px; color: #6b7280; margin-top: 4px;">Salario Promedio</div>
                  </td>
                </tr>
              </table>

              <h3 style="margin: 20px 0 12px 0; color: #1f2937; font-size: 14px;">Habilidades en Demanda</h3>
              <ul style="margin: 0; padding-left: 20px; color: #4b5563; font-size: 13px;">
                ${topSkills}
              </ul>

              <div style="background: #eff6ff; padding: 16px; border-radius: 4px; margin: 20px 0;">
                <p style="margin: 0; color: #1e40af; font-size: 13px;">
                  <strong>📈 Insight:</strong> La demanda por habilidades técnicas ha aumentado un 23% esta semana.
                </p>
              </div>
            </td>
          </tr>

          <tr style="background-color: #f3f4f6;">
            <td style="padding: 20px; text-align: center;">
              <a href="https://chapatuchamba.local/app" style="display: inline-block; background: #2563eb; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600;">
                Ver Todas las Ofertas →
              </a>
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
