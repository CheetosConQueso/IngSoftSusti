import { Resend } from 'resend';
import { UserProfile, JobListing } from '../types';

const APP_URL = 'https://chapatuchamba-cdd3a.web.app'; // TODO: Reemplazar con tu dominio de producción

/**
 * IMPORTANTE: El dominio del correo 'from' debe estar verificado en tu cuenta de Resend.
 * Se gestiona a través de la variable de entorno RESEND_FROM_EMAIL.
 * Para pruebas, 'onboarding@resend.dev' es una opción válida.
 */
const FROM_EMAIL =
  process.env.RESEND_FROM_EMAIL || 'ChapaTuChamba <onboarding@resend.dev>';

/**
 * Genera un cuerpo de correo electrónico HTML profesional para las alertas de trabajo.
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
 * Envía un correo electrónico de alerta de trabajo a un usuario.
 */
export const sendJobAlertEmail = async (user: UserProfile, jobs: JobListing[]): Promise<void> => {
  if (!user.email) {
    console.error(`Usuario ${user.uid} no tiene un email para notificar.`);
    return;
  }

  /**
   * Se inicializa el cliente de Resend aquí (lazy initialization) en lugar de en el ámbito global.
   * Esto evita errores de despliegue y timeouts, ya que asegura que las variables de entorno
   * (especialmente los secretos como la API key) estén disponibles cuando se invoca la función.
   */
  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) {
    console.error('Error crítico: La variable de entorno RESEND_API_KEY no está configurada en el entorno de la función.');
    // No se puede continuar sin la clave de API.
    return;
  }
  const resend = new Resend(resendApiKey);

  try {
    await resend.emails.send({
      from: FROM_EMAIL,
      to: user.email,
      subject: '🔔 Nuevas Alertas de Empleo para Ti',
      html: createJobAlertEmailBody(user, jobs),
    });
    console.log(`Correo de alerta enviado a ${user.email}`);
  } catch (error) {
    console.error(`Error enviando correo a ${user.email}:`, error);
    // Resend puede devolver errores específicos que podrías querer manejar
    // de forma diferente. Por ahora, solo los registramos.
  }
};