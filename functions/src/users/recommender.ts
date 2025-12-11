// old path: functions/src/api/recommender.ts
// new path: functions/src/users/recommender.ts
// Comentario: Se ha movido la lógica del motor de recomendaciones a la carpeta de dominio 'users'.

import { onSchedule } from 'firebase-functions/v2/scheduler';
import { logger } from 'firebase-functions';
import * as admin from 'firebase-admin';
import { db } from '../core/firebase';
import { JobListing, UserPreferencesDoc as UserPreferences } from '../utils/types';

const DAILY_MIDNIGHT_SCHEDULE = '0 0 * * *';

export function calculateJobMatchScore(job: JobListing, prefs: UserPreferences): number {
  let score = 0;
  const weights = {
    keywords: parseFloat(process.env.RECOMMENDATION_WEIGHT_KEYWORDS || '0.5'),
    location: parseFloat(process.env.RECOMMENDATION_WEIGHT_LOCATION || '0.3'),
    salary: parseFloat(process.env.RECOMMENDATION_WEIGHT_SALARY || '0.2'),
  };

  const jobText = `${job.title} ${job.description} ${(job.skills || []).join(' ')}`.toLowerCase();
  const userKeywords = (prefs.keywords || [])
    .map((k: string) => k.toLowerCase())
    .filter((k: string) => k.length > 1);

  if (userKeywords.length > 0) {
    const matchedKeywords = userKeywords.filter((keyword: string) => jobText.includes(keyword));
    score += (matchedKeywords.length / userKeywords.length) * weights.keywords;
  }

  const jobLocation = job.location?.toLowerCase() || '';
  const userLocations = (prefs.locations || []).map((l: string) => l.toLowerCase()).filter(Boolean);
  const wantsRemote = userLocations.includes('remote');

  if (userLocations.length > 0) {
    const locationMatch = userLocations.some(
      (loc: string) => loc !== 'remote' && jobLocation.includes(loc)
    );
    if ((wantsRemote && jobLocation.includes('remote')) || locationMatch) {
      score += weights.location;
    }
  } else {
    score += weights.location * 0.5;
  }

  if (prefs.minSalary > 0) {
    const jobMinSalary = job.salary?.min || 0;
    if (jobMinSalary >= prefs.minSalary) {
      score += weights.salary;
    } else if (jobMinSalary > 0) {
      const ratio = jobMinSalary / prefs.minSalary;
      score += weights.salary * ratio * 0.5;
    }
  } else {
    score += weights.salary * 0.5;
  }

  return Math.min(score, 1);
}

export async function runRecommendationEngine() {
  logger.info('Iniciando runRecommendationEngine...');
  const usersSnapshot = await db.collection('users').get();
  const jobsSnapshot = await db.collection('jobs').orderBy('postedAt', 'desc').limit(500).get();
  const allJobs = jobsSnapshot.docs.map((doc) => doc.data() as JobListing);

  if (usersSnapshot.empty || jobsSnapshot.empty) {
    logger.info('No hay usuarios o trabajos para procesar para las recomendaciones.');
    return;
  }

  const processUserRecommendations = async (userDoc: admin.firestore.QueryDocumentSnapshot) => {
    const userId = userDoc.id;
    const prefs = userDoc.data()?.preferences as UserPreferences | undefined;

    if (!prefs) {
      logger.info(`El usuario ${userId} no tiene preferencias, saltando.`);
      return;
    }

    const scoredJobs = allJobs
      .map((job) => ({
        job,
        score: calculateJobMatchScore(job, prefs),
      }))
      .filter(({ score }) => {
        const threshold = parseFloat(process.env.RECOMMENDATION_SCORE_THRESHOLD || '0.4');
        return score >= threshold;
      })
      .sort(({ score: a }, { score: b }) => b - a)
      .slice(0, 20);

    if (scoredJobs.length > 0) {
      const recommendation = {
        generatedAt: admin.firestore.Timestamp.now(),
        jobs: scoredJobs.map((j) => ({ jobId: j.job.id, score: j.score })),
      };
      const today = new Date().toISOString().split('T')[0];
      await db.collection(`users/${userId}/recommendations`).doc(today).set(recommendation);
      logger.info(`Recomendaciones generadas para el usuario ${userId}.`);
    }
  };

  await Promise.all(usersSnapshot.docs.map(processUserRecommendations));

  logger.info('El motor de recomendaciones ha completado.');
}

export const recommendationEngine = onSchedule(
  {
    schedule: process.env.RECOMMENDATION_ENGINE_SCHEDULE || DAILY_MIDNIGHT_SCHEDULE,
  },
  runRecommendationEngine
);
