/**
 * Servicio de envío de emails con Resend API
 * Maneja notificaciones y reportes de empleos
 */
import { CleanJob } from '../utils/types';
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
export declare class ResendService {
    /**
     * Envía un email a través de Resend
     */
    static sendEmail(params: SendEmailParams): Promise<SendEmailResult>;
    /**
     * Envía notificación con ofertas de empleo
     */
    static sendJobNotification(userEmail: string, jobs: CleanJob[], userName?: string, format?: 'summary' | 'detailed'): Promise<SendEmailResult>;
    /**
     * Envía reporte semanal o mensual
     */
    static sendJobReport(userEmail: string, jobs: CleanJob[], userName?: string, period?: 'weekly' | 'monthly'): Promise<SendEmailResult>;
    /**
     * Genera HTML para notificación de empleos
     */
    private static generateJobNotificationHtml;
    /**
     * Genera HTML para reporte de empleos
     */
    private static generateJobReportHtml;
    /**
     * Genera HTML para tarjeta de empleo
     */
    private static generateJobCardHtml;
}
export {};
