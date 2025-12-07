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

// Importa y re-exporta las funciones para que Firebase las detecte.
export * from './api';
export * from './jobs';
export * from './notifications/email';
// No es necesario exportar servicios, solo las funciones que se despliegan.

// Función de prueba
export const helloChapaTuChamba = onRequest((req, res) => {
  logger.info('Hello logs!', { structuredData: true });
  res.send('¡Hola desde las funciones de ChapaTuChamba! ✅');
});
