/**
 * Servicio para hacer matching entre empleos y preferencias de usuario
 * Calcula puntajes de relevancia basados en múltiples factores
 */

import { CleanJob, MatchedJob, UserPreferencesDoc } from '../types';
import * as admin from 'firebase-admin';

export class JobMatchingService {
  /**
   * Calcula el puntaje de matching entre un empleo y las preferencias del usuario
   * Retorna un número entre 0 y 100
   */
  static calculateMatchScore(
    job: CleanJob,
    preferences: UserPreferencesDoc
  ): { score: number; reasons: string[] } {
    let score = 0;
    const reasons: string[] = [];
    const maxScore = 100;

    // 1. Coincidencia de ubicación (20 puntos)
    if (this.matchesLocation(job.location, preferences.locations)) {
      score += 20;
      reasons.push('Ubicación coincide con preferencias');
    } else {
      score += 5; // Pequeño punto si no es exacta
    }

    // 2. Coincidencia de tipo de empleo (15 puntos)
    if (job.employmentType && preferences.jobTypes?.includes(job.employmentType)) {
      score += 15;
      reasons.push(`Tipo de empleo ${job.employmentType} coincide`);
    }

    // 3. Coincidencia de palabras clave (25 puntos)
    const keywordMatches = this.matchKeywords(job, preferences.keywords);
    if (keywordMatches > 0) {
      score += Math.min(25, keywordMatches * 5);
      reasons.push(`${keywordMatches} palabra(s) clave coinciden en el título o descripción`);
    }

    // 4. Coincidencia de habilidades (20 puntos)
    const skillMatches = this.matchSkills(job.skills || [], preferences.skills || []);
    if (skillMatches > 0) {
      score += Math.min(20, skillMatches * 3);
      reasons.push(`${skillMatches} habilidad(s) requerida(s) coinciden`);
    }

    // 5. Rango de salario (20 puntos)
    if (job.salary?.min) {
      if (
        job.salary.min >= preferences.minSalary &&
        (!preferences.maxSalary || (job.salary.max && job.salary.max <= preferences.maxSalary))
      ) {
        score += 20;
        reasons.push('Salario dentro del rango preferido');
      } else if (job.salary.min >= preferences.minSalary) {
        score += 10;
        reasons.push('Salario superior al mínimo preferido');
      }
    }

    // 6. Experiencia requerida (bonus/penalty)
    if (preferences.experience && job.description) {
      if (this.matchesExperience(job.description, preferences.experience)) {
        score += 5;
        reasons.push('Nivel de experiencia coincide');
      }
    }

    // 7. Recencia del empleo (bonus si fue publicado recientemente)
    if (job.postedDate) {
      const postedDateTime =
        job.postedDate instanceof admin.firestore.Timestamp ? job.postedDate.toDate() : job.postedDate;
      const daysOld = Math.floor((Date.now() - postedDateTime.getTime()) / (1000 * 60 * 60 * 24));
      if (daysOld <= 7) {
        score += 5;
        reasons.push('Oferta publicada recientemente');
      }
    }

    return {
      score: Math.min(maxScore, score),
      reasons,
    };
  }

  /**
   * Crea un MatchedJob a partir de un CleanJob
   */
  static createMatchedJob(
    job: CleanJob,
    userId: string,
    matchScore: number,
    matchReasons: string[]
  ): MatchedJob {
    return {
      ...job,
      userId,
      matchScore,
      matchReasons,
      createdAt: admin.firestore.Timestamp.now(),
    };
  }

  /**
   * Filtra empleos por score mínimo
   */
  static filterByMinScore(matchedJobs: MatchedJob[], minScore: number = 30): MatchedJob[] {
    return matchedJobs.filter((job) => job.matchScore >= minScore);
  }

  /**
   * Ordena empleos por score descendente
   */
  static sortByScore(matchedJobs: MatchedJob[]): MatchedJob[] {
    return [...matchedJobs].sort((a, b) => b.matchScore - a.matchScore);
  }

  /**
   * Verifica si la ubicación del empleo coincide con preferencias
   */
  private static matchesLocation(jobLocation: string, preferredLocations: string[]): boolean {
    const jobLoc = jobLocation.toLowerCase().trim();
    return preferredLocations.some(
      (pref) => jobLoc.includes(pref.toLowerCase()) || pref.toLowerCase().includes(jobLoc)
    );
  }

  /**
   * Cuenta coincidencias de palabras clave
   */
  private static matchKeywords(job: CleanJob, keywords: string[]): number {
    const searchText = `${job.title} ${job.company} ${job.description || ''}`.toLowerCase();
    return keywords.filter((keyword) => searchText.includes(keyword.toLowerCase())).length;
  }

  /**
   * Cuenta coincidencias de habilidades
   */
  private static matchSkills(jobSkills: string[], userSkills: string[]): number {
    return jobSkills.filter((skill) =>
      userSkills.some(
        (userSkill) =>
          skill.toLowerCase().includes(userSkill.toLowerCase()) ||
          userSkill.toLowerCase().includes(skill.toLowerCase())
      )
    ).length;
  }

  /**
   * Verifica si el nivel de experiencia del empleo coincide con las preferencias
   */
  private static matchesExperience(description: string, experienceLevel: string): boolean {
    const desc = description.toLowerCase();
    const experienceKeywords: Record<string, string[]> = {
      'Sin experiencia': ['sin experiencia', 'junior', 'entry level', 'principiante'],
      Junior: ['junior', 'jr', 'entry level', '0-2 years', '1-2 años'],
      Mid: ['mid-level', 'mid level', '3-5 years', '2-5 años', 'experienced'],
      Senior: ['senior', 'sr', 'sr.', '5+ years', '5+ años', 'lead', 'expert'],
    };

    const keywords = experienceKeywords[experienceLevel] || [];
    return keywords.some((keyword) => desc.includes(keyword));
  }
}
