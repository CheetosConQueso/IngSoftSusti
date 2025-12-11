/**
 * Servicio de envío de emails con Resend API
 * Maneja notificaciones y reportes de empleos
 */

import axios, { isAxiosError } from 'axios';
import { CleanJob } from '../utils/types';
import { format as formatDate } from 'date-fns';
import { es } from 'date-fns/locale';
import * as functions from 'firebase-functions';

const RESEND_API_KEY = process.env.RESEND_API_KEY || '';
const RESEND_API_URL = 'https://api.resend.com/emails';
const SENDER_EMAIL = 'noreply@chapatuchamba.com';
const SENDER_NAME = 'ChapaTuChamba';

interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}

interface SendEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export class ResendService {
  /**
   * Envía un email a través de Resend
   */
  static async sendEmail(params: SendEmailParams): Promise<SendEmailResult> {
    try {
      if (!RESEND_API_KEY) {
        functions.logger.warn('[RESEND] API key not configured, using simulation mode');
        return {
          success: true,
          messageId: `sim-${Date.now()}`,
        };
      }

      const response = await axios.post(
        RESEND_API_URL,
        {
          from: `${SENDER_NAME} <${SENDER_EMAIL}>`,
          to: params.to,
          subject: params.subject,
          html: params.html,
          reply_to: params.replyTo || 'support@chapatuchamba.com',
        },
        {
          headers: {
            Authorization: `Bearer ${RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
        }
      );

      functions.logger.info('[RESEND] Email sent successfully', {
        to: params.to,
        messageId: response.data.id,
      });

      return {
        success: true,
        messageId: response.data.id,
      };
    } catch (error: unknown) {
      let errorMessage = 'An unknown error occurred';
      if (isAxiosError(error)) {
        errorMessage = error.response?.data?.message || error.message;
      } else if (error instanceof Error) {
        errorMessage = error.message;
      }

      functions.logger.error('[RESEND] Error sending email:', {
        to: params.to,
        error: errorMessage,
      });

      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Envía notificación con ofertas de empleo
   */
  static async sendJobNotification(
    userEmail: string,
    jobs: CleanJob[],
    userName: string = 'Usuario',
    format: 'summary' | 'detailed' = 'summary'
  ): Promise<SendEmailResult> {
    try {
      const htmlContent = this.generateJobNotificationHtml(jobs, userName, format);

      return await this.sendEmail({
        to: userEmail,
        subject: `🎯 ${jobs.length} nuevas ofertas de trabajo para ti - ${formatDate(
          new Date(),
          'd MMM yyyy',
          { locale: es }
        )}`,
        html: htmlContent,
      });
    } catch (error: unknown) {
      functions.logger.error('[RESEND] Error sending job notification:', error);
      throw error;
    }
  }

  /**
   * Envía reporte semanal o mensual
   */
  static async sendJobReport(
    userEmail: string,
    jobs: CleanJob[],
    userName: string = 'Usuario',
    period: 'weekly' | 'monthly' = 'weekly'
  ): Promise<SendEmailResult> {
    try {
      const htmlContent = this.generateJobReportHtml(jobs, userName, period);

      const periodLabel = period === 'weekly' ? 'Semanal' : 'Mensual';

      return await this.sendEmail({
        to: userEmail,
        subject: `📊 Reporte ${periodLabel} de Oportunidades Laborales - ${formatDate(
          new Date(),
          'd MMM yyyy',
          { locale: es }
        )}`,
        html: htmlContent,
      });
    } catch (error: unknown) {
      functions.logger.error('[RESEND] Error sending job report:', error);
      throw error;
    }
  }

  /**
   * Genera HTML para notificación de empleos
   */
  private static generateJobNotificationHtml(
    jobs: CleanJob[],
    userName: string,
    format: 'summary' | 'detailed'
  ): string {
    const jobsHtml = jobs.map((job) => this.generateJobCardHtml(job, format)).join('\n');

    return `
<!DOCTYPE html>
<html dir="ltr" lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width" />
  <style>
    body { font-family: Arial, sans-serif; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 8px; }
    .job-card { border: 1px solid #ddd; padding: 15px; margin: 10px 0; border-radius: 8px; }
    .job-title { font-size: 18px; font-weight: bold; color: #667eea; }
    .job-company { color: #666; font-size: 14px; }
    .job-location { color: #999; font-size: 12px; }
    .job-description { margin-top: 10px; font-size: 13px; line-height: 1.5; }
    .job-salary { color: #27ae60; font-weight: bold; }
    .button { display: inline-block; background: #667eea; color: white; padding: 10px 20px; border-radius: 5px; text-decoration: none; margin-top: 10px; }
    .footer { text-align: center; color: #999; font-size: 12px; margin-top: 20px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Hola ${userName}! 👋</h1>
      <p>Hemos encontrado ${jobs.length} ${
        jobs.length === 1 ? 'nueva oportunidad' : 'nuevas oportunidades'
      } que se ajustan a tu perfil</p>
    </div>
    
    <div class="jobs">
      ${jobsHtml}
    </div>
    
    <div class="footer">
      <p>Puedes cambiar tus preferencias de notificación en tu cuenta de ChapaTuChamba</p>
      <p>© 2025 ChapaTuChamba. Todos los derechos reservados.</p>
    </div>
  </div>
</body>
</html>
    `;
  }

  /**
   * Genera HTML para reporte de empleos
   */
  private static generateJobReportHtml(
    jobs: CleanJob[],
    userName: string,
    period: 'weekly' | 'monthly'
  ): string {
    const periodLabel = period === 'weekly' ? 'Semanal' : 'Mensual';
    const avgSalary =
      jobs.reduce((sum, job) => {
        const salary = job.salaryMax || job.salaryMin || 0;
        return sum + salary;
      }, 0) / (jobs.length || 1);

    const skillsCount: Record<string, number> = {};
    jobs.forEach((job) => {
      job.skills?.forEach((skill) => {
        skillsCount[skill] = (skillsCount[skill] || 0) + 1;
      });
    });

    const topSkills = Object.entries(skillsCount)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([skill, count]) => `${skill} (${count})`)
      .join(', ');

    const jobsHtml = jobs
      .slice(0, 10)
      .map((job) => this.generateJobCardHtml(job, 'summary'))
      .join('\n');

    return `
<!DOCTYPE html>
<html dir="ltr" lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width" />
  <style>
    body { font-family: Arial, sans-serif; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 8px; }
    .stats { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 20px 0; }
    .stat { background: #f5f5f5; padding: 15px; border-radius: 8px; }
    .stat-value { font-size: 24px; font-weight: bold; color: #667eea; }
    .stat-label { color: #666; font-size: 12px; }
    .job-card { border: 1px solid #ddd; padding: 15px; margin: 10px 0; border-radius: 8px; }
    .button { display: inline-block; background: #667eea; color: white; padding: 10px 20px; border-radius: 5px; text-decoration: none; }
    .footer { text-align: center; color: #999; font-size: 12px; margin-top: 20px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Reporte ${periodLabel} de Oportunidades 📊</h1>
      <p>Hola ${userName}, aquí está tu resumen laboral</p>
    </div>
    
    <div class="stats">
      <div class="stat">
        <div class="stat-value">${jobs.length}</div>
        <div class="stat-label">Ofertas encontradas</div>
      </div>
      <div class="stat">
        <div class="stat-value">$${Math.round(avgSalary / 1000)}K</div>
        <div class="stat-label">Salario promedio</div>
      </div>
    </div>
    
    ${
      topSkills
        ? `
    <div style="background: #f5f5f5; padding: 15px; border-radius: 8px; margin: 20px 0;">
      <strong>Top Skills:</strong> ${topSkills}
    </div>
    `
        : ''
    }
    
    <h2>Ofertas Destacadas</h2>
    <div class="jobs">
      ${jobsHtml}
    </div>
    
    <div style="text-align: center; margin: 20px 0;">
      <a href="https://chapatuchamba.com/jobs" class="button">Ver todas las ofertas</a>
    </div>
    
    <div class="footer">
      <p>© 2025 ChapaTuChamba. Todos los derechos reservados.</p>
    </div>
  </div>
</body>
</html>
    `;
  }

  /**
   * Genera HTML para tarjeta de empleo
   */
  private static generateJobCardHtml(job: CleanJob, format: 'summary' | 'detailed'): string {
    const salary = job.salaryMin
      ? `$${job.salaryMin.toLocaleString()} - $${
          job.salaryMax?.toLocaleString() || 'No especificado'
        } ${job.salaryCurrency || 'USD'}`
      : 'Salario no disponible';

    return `
<div class="job-card">
  <div class="job-title">${job.title}</div>
  <div class="job-company">${job.company}</div>
  <div class="job-location">📍 ${job.location}</div>
  <div class="job-salary">💰 ${salary}</div>
  ${
    job.employmentType
      ? `<div style="font-size: 12px; color: #666;">Tipo: ${job.employmentType}</div>`
      : ''
  }
  ${
    format === 'detailed' && job.description
      ? `<div class="job-description">${job.description.substring(0, 300)}...</div>`
      : ''
  }
  ${job.jobUrl ? `<a href="${job.jobUrl}" class="button" target="_blank">Ver oferta</a>` : ''}
</div>
    `;
  }
}
