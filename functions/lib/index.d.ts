/**
 * Punto de entrada principal para todas las Cloud Functions del proyecto.
 * Cada módulo (api, notifications) agrupa y exporta sus funciones.
 */
import * as functions from "firebase-functions";
import "./core/firebase";
export * from "./api";
export * from "./notifications/email";
export declare const helloChapaTuChamba: functions.HttpsFunction;
