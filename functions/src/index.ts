/**
 * Punto de entrada principal para todas las Cloud Functions del proyecto.
 * Cada módulo (api, notifications) agrupa y exporta sus funciones.
 */

import * as functions from 'firebase-functions';
import './core/firebase'; // Asegura que Firebase se inicialice una sola vez

// Importa y re-exporta las funciones para que Firebase las detecte.
export * from './api';
export * from './notifications/email';
// No es necesario exportar servicios, solo las funciones que se despliegan.

// Función de prueba
export const helloChapaTuChamba = functions.https.onRequest((req, res) => {
  functions.logger.info('Hello logs!', { structuredData: true });
  res.send('¡Hola desde las funciones de ChapaTuChamba! ✅');
});
