/**
 * Punto de entrada principal para todas las Cloud Functions del proyecto.
 * Cada módulo (api, notifications) agrupa y exporta sus funciones.
 */

import { onRequest } from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import * as dotenv from 'dotenv';

// Carga las variables de entorno desde el archivo .env al inicio
dotenv.config();
import './core/firebase'; // Asegura que Firebase se inicialice una sola vez

/**
 * --- CONFIGURACIÓN PARA DESARROLLO Y PRODUCCIÓN ---
 * Para evitar consumir cuota de Firebase durante el desarrollo, puedes
 * cambiar qué funciones se despliegan.
 */

// MODO DESARROLLO: Despliega solo el endpoint para ejecutar trabajos manualmente.
export * from './dev';

// MODO PRODUCCIÓN: Cuando quieras que los trabajos se ejecuten automáticamente,
// comenta la línea de './dev' y descomenta las siguientes.
// export * from './api';
// export * from './jobs';
// export * from './notifications/email';

// Función de prueba
export const helloChapaTuChamba = onRequest((req, res) => {
  logger.info('Hello logs!', { structuredData: true });
  res.send('¡Hola desde las funciones de ChapaTuChamba! ✅');
});
