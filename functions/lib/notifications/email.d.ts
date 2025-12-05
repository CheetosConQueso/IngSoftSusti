/**
 * Funciones para envío de notificaciones por email
 * Se ejecutan de forma programada o triggered
 */
import * as functions from 'firebase-functions';
/**
 * Envía notificaciones de empleos a los usuarios según sus preferencias
 * Se ejecuta cada 6 horas
 */
export declare const sendJobNotifications: functions.CloudFunction<unknown>;
/**
 * Envía reporte semanal
 * Se ejecuta cada lunes a las 9 AM
 */
export declare const sendWeeklyJobReport: functions.CloudFunction<unknown>;
/**
 * Envía reporte mensual
 * Se ejecuta el primer día de cada mes a las 9 AM
 */
export declare const sendMonthlyJobReport: functions.CloudFunction<unknown>;
