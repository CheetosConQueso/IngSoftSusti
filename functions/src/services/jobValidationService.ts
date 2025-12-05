/**
 * Servicio para validar y filtrar empleos
 * Verifica expiración, disponibilidad del sitio web, etc.
 */

import { RawJob, CleanJob, ValidationResult } from '../utils/types';
import * as functions from 'firebase-functions';
import axios from 'axios';

export class JobValidationService {
  /**
   * Valida un trabajo crudo
   */
  static validateRawJob(job: RawJob): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validaciones requeridas
    if (!job.title || job.title.trim().length === 0) {
      errors.push('El título del trabajo es requerido');
    }

    if (!job.company || job.company.trim().length === 0) {
      errors.push('El nombre de la empresa es requerido');
    }

    if (!job.location || job.location.trim().length === 0) {
      errors.push('La ubicación es requerida');
    }

    // Validaciones de contenido
    if (!job.description || job.description.trim().length < 50) {
      warnings.push('La descripción del trabajo es muy corta');
    }

    // Validación de URL
    if (job.jobUrl && !this.isValidUrl(job.jobUrl)) {
      warnings.push('La URL del trabajo no parece válida');
    }

    // Validación de salario
    if (job.salaryMin && job.salaryMax && job.salaryMin > job.salaryMax) {
      warnings.push('El salario mínimo es mayor que el máximo');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Verifica si un trabajo ha expirado
   */
  static isJobExpired(job: RawJob): boolean {
    if (!job.expiryDate) return false;
    return new Date(job.expiryDate) < new Date();
  }

  /**
   * Verifica si el sitio web del trabajo es accesible
   */
  static async checkWebsiteAvailability(jobUrl: string): Promise<boolean> {
    try {
      if (!jobUrl || !this.isValidUrl(jobUrl)) {
        return false;
      }

      const response = await axios.head(jobUrl, {
        timeout: 5000,
        maxRedirects: 5,
      });

      // Status 200-299 son válidos
      return response.status >= 200 && response.status < 300;
    } catch (error) {
      functions.logger.warn(`[JOB_VALIDATION] Website check failed for ${jobUrl}:`, error);
      return false;
    }
  }

  /**
   * Verifica si la URL es válida
   */
  private static isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Limpia un trabajo (convierto RawJob a CleanJob)
   */
  static async cleanJob(rawJob: RawJob): Promise<CleanJob> {
    const validation = this.validateRawJob(rawJob);
    const isExpired = this.isJobExpired(rawJob);

    // Verifica disponibilidad del sitio web (con timeout)
    let isWebsiteAvailable = false;
    let websiteCheckDate: Date | undefined;

    if (rawJob.jobUrl && !isExpired) {
      try {
        isWebsiteAvailable = await Promise.race([
          this.checkWebsiteAvailability(rawJob.jobUrl),
          new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 3000)),
        ]);
        websiteCheckDate = new Date();
      } catch (error) {
        functions.logger.warn('[JOB_VALIDATION] Website check error:', error);
        isWebsiteAvailable = false;
      }
    }

    return {
      ...rawJob,
      isValid: validation.isValid && !isExpired && isWebsiteAvailable,
      validatedAt: new Date(),
      validationNotes: [
        ...validation.errors,
        ...validation.warnings,
        isExpired ? 'Job has expired' : null,
        !isWebsiteAvailable && rawJob.jobUrl ? 'Website not available' : null,
      ]
        .filter(Boolean)
        .join(' | '),
      isExpired,
      isWebsiteAvailable,
      website: rawJob.jobUrl,
      websiteCheckDate,
    };
  }

  /**
   * Limpia múltiples trabajos
   */
  static async cleanJobs(rawJobs: RawJob[]): Promise<CleanJob[]> {
    return Promise.all(rawJobs.map((job) => this.cleanJob(job)));
  }

  /**
   * Filtra solo los trabajos válidos
   */
  static filterValidJobs(cleanJobs: CleanJob[]): CleanJob[] {
    return cleanJobs.filter(
      (job) => job.isValid && !job.isExpired && job.isWebsiteAvailable
    );
  }
}
