/**
 * Punto de entrada principal para todas las Cloud Functions del proyecto.
 * Cada módulo (api, notifications) agrupa y exporta sus funciones.
 */

import { onRequest } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions';
import './core/firebase'; // Asegura que Firebase se inicialice una sola vez

/**
 * --- CONFIGURACIÓN PARA DESARROLLO Y PRODUCCIÓN ---
 * Para evitar consumir cuota de Firebase durante el desarrollo, puedes
 * cambiar qué funciones se despliegan.
 *
 * IMPORTANTE: La advertencia sobre 'firebase-functions' desactualizado
 * requiere que todas las funciones en los archivos importados (dev, jobs, etc.)
 * también sean actualizadas a la sintaxis v2 para que el deploy funcione
 * después de actualizar las dependencias.
 */

// MODO DESARROLLO: Despliega solo el endpoint para ejecutar trabajos manualmente.
export * from './dev';

// MODO PRODUCCIÓN: Cuando quieras que los trabajos se ejecuten automáticamente,
// comenta la línea de './dev' y descomenta las siguientes.
export * from './api';
export * from './jobs';
export * from './notifications/email';
export * from './admin'; // <-- AÑADIR ESTA LÍNEA

// Función de prueba (ya usa la sintaxis v2 correcta)
export const helloChapaTuChamba = onRequest((req, res) => {
  logger.info('Hello logs!', { structuredData: true });
  res.send('¡Hola desde las funciones de ChapaTuChamba! ✅');
});
