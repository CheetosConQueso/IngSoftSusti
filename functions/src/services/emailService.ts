import { logger } from 'firebase-functions';
import { getResendClient } from '../core/clients';
import type { UserProfile, JobListing } from '../types';

const APP_URL = process.env.APP_URL || 'https://chapatuchamba-cdd3a.web.app';

/**
 * IMPORTANTE: El dominio del correo 'from' debe estar verificado en tu cuenta de Resend.
 * Se gestiona a través de la variable de entorno RESEND_FROM_EMAIL.
 */
const FROM_EMAIL =
  // Forzamos el uso del correo de onboarding de Resend para pruebas,
  // ya que no requiere verificación de dominio y evita problemas con variables de entorno.
  'Resend <onboarding@resend.dev>';

/**
 * Envía un correo electrónico utilizando el proveedor configurado (Resend).
 * Incluye un modo de simulación si la clave de API no está disponible.
 *
 * @param to Correo del destinatario.
 * @param subject Asunto del correo.
 * @param htmlBody Cuerpo del correo en formato HTML.
 */
export async function sendEmail(to: string, subject: string, htmlBody: string): Promise<void> {
  const resendClient = await getResendClient();

  // Modo de simulación para entornos de desarrollo o pruebas
  if (!resendClient) {
    logger.warn('Resend API key no configurada. Se simulará el envío de correo.');
    logger.info(`(Simulación) Para: ${to}`);
    logger.info(`(Simulación) Asunto: ${subject}`);
    logger.info(`(Simulación) Cuerpo: ${htmlBody.substring(0, 200)}...`);
    return;
  }

  logger.info(`Enviando correo real vía Resend a: ${to}`);
  try {
    const { data, error } = await resendClient.emails.send({
      from: FROM_EMAIL,
      to: [to],
      subject: subject,
      html: htmlBody,
    });

    if (error) throw error; // El error de Resend será capturado por el bloque catch.

    logger.info(`Correo enviado exitosamente a ${to}. ID: ${data?.id}`);
  } catch (error) {
    logger.error(`Error al enviar correo a ${to} usando Resend:`, error);
    throw error; // Relanzamos para que el llamador pueda manejarlo.
  }
}

/**
 * Crea el cuerpo HTML para el correo de alerta de nuevos trabajos.
 */
const createJobAlertEmailBody = (user: UserProfile, jobs: JobListing[]): string => {
  const jobItems = jobs
    .map(
      (job) => `
    <div style="border-bottom: 1px solid #eee; padding: 10px 0;">
      <h3 style="margin: 0; color: #0052cc;">${job.title}</h3>
      <p style="margin: 5px 0; color: #555;"><strong>Empresa:</strong> ${job.company}</p>
      <p style="margin: 5px 0; color: #555;"><strong>Ubicación:</strong> ${job.location}</p>
      <a href="${job.jobUrl}" style="color: #0052cc; text-decoration: none;">Ver oferta</a>
    </div>
  `
    )
    .join('');

  return `
    <div style="font-family: Arial, sans-serif; color: #333;">
      <h2>Hola ${user.name || 'explorador de talentos'},</h2>
      <p>Aquí tienes tu resumen de empleos basado en tus preferencias:</p>
      ${jobItems}
      <p style="margin-top: 20px;">Puedes ajustar tus <a href="${APP_URL}/notification-settings">preferencias de notificación</a> en cualquier momento.</p>
      <p style="font-size: 0.8em; color: #999;">ChapaTuChamba Inc.</p>
    </div>
  `;
};

/**
 * Crea el cuerpo HTML para el correo de trabajos recomendados.
 */
export function createRecommendedJobsEmailBody(displayName: string | null, jobs: JobListing[]): string {
  const jobItems = jobs
    .map(
      (job) =>
        `<li style="margin-bottom: 15px;"><a href="${job.jobUrl}" style="font-weight: bold; color: #0052cc; text-decoration: none;">${job.title}</a> en ${job.company}</li>`
    )
    .join('');

  return `
    <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
      <h1>¡Hola ${displayName || 'crack'}!</h1>
      <p>Aquí tienes los empleos que nuestro sistema ha encontrado hoy para ti, basados en tu perfil y preferencias:</p>
      <ul style="list-style-type: none; padding-left: 0;">
        ${jobItems}
      </ul>
      <p>¡Mucha suerte en tu búsqueda!</p>
      <br/>
      <p style="font-size: 0.8em; color: #999;">Para ajustar tus notificaciones, visita tu perfil en ChapaTuChamba.</p>
    </div>
  `;
}

/**
 * Envía un correo de alerta de trabajo a un usuario utilizando el servicio centralizado.
 */
export const sendJobAlertEmail = async (user: UserProfile, jobs: JobListing[]): Promise<void> => {
  if (!user.email) {
    console.error(`Usuario ${user.uid} no tiene un email para notificar.`);
    return;
  }
  
  const subject = '🔔 Nuevas Alertas de Empleo para Ti';
  const body = createJobAlertEmailBody(user, jobs);
  
  // Reutilizamos la función de envío consolidada.
  await sendEmail(user.email, subject, body);
};