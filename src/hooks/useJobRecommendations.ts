import { useEffect, useState } from 'react';
import jobStorageService from '@/services/jobStorageService';
import { JobListing } from '@/services/jobSearchService';

// Tipo genérico para trabajar con cualquier tipo de job
interface JobWithId {
  id: string;
  title: string;
  company: string;
  location?: string;
  salary?: string | { min: number; max: number; currency: string };
  description?: string;
  jobUrl?: string;
  source?: string;
  postedDate?: Date | string;
  employmentType?: string;
  skills?: string[];
  [key: string]: unknown;
}

interface RecommendationResult<T extends JobWithId = JobWithId> {
  recommendedJobs: T[];
  scores: Record<string, number>;
  loading: boolean;
  error: string | null;
  matchPercentage: (jobId: string) => string;
}

/**
 * Hook para obtener recomendaciones personalizadas de empleos
 * basadas en preferencias del usuario y algoritmo de matching
 */
export const useJobRecommendations = <T extends JobWithId = JobWithId>(
  userId: string | undefined,
  allJobs: T[],
  matchThreshold: number = 0.5
): RecommendationResult<T> => {
  const [recommendedJobs, setRecommendedJobs] = useState<T[]>([]);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId || allJobs.length === 0) {
      setRecommendedJobs([]);
      setScores({});
      return;
    }

    const fetchRecommendations = async () => {
      setLoading(true);
      setError(null);

      try {
        // Convertir los trabajos al formato `JobListing` que espera el servicio de notificaciones.
        // Esto asegura que propiedades requeridas como `location` y `jobUrl` siempre existan.
        const jobsForMatching: JobListing[] = allJobs.map((job) => ({
          id: job.id,
          title: job.title,
          company: job.company,
          location: job.location || '',
          jobUrl: job.jobUrl || '',
          description: job.description || '',
          skills: job.skills || [],
          employmentType: job.employmentType,
          // `JobListing` espera un objeto de salario, no un string.
          salary: typeof job.salary === 'object' ? job.salary : undefined,
        }));

        const result = await jobStorageService.getRecentJobsForNotification(
          userId,
          jobsForMatching,
          matchThreshold
        );

        // Mapear resultados de vuelta al tipo original
        const recommendedIds = new Set(result.jobs.map((j) => j.id));
        const filteredAndSorted = allJobs
          .filter((job) => recommendedIds.has(job.id))
          .sort((a, b) => (result.scores[b.id] || 0) - (result.scores[a.id] || 0));

        setRecommendedJobs(filteredAndSorted);
        setScores(result.scores);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error fetching recommendations');
        console.error('Error in useJobRecommendations:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchRecommendations();
  }, [userId, allJobs, matchThreshold]);

  const matchPercentage = (jobId: string): string => {
    const score = scores[jobId] || 0;
    return `${Math.round(score * 100)}%`;
  };

  return {
    recommendedJobs,
    scores,
    loading,
    error,
    matchPercentage,
  };
};
