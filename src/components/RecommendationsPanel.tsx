import React, { FC, useState } from 'react';
import { Brain, TrendingUp, Loader } from 'lucide-react';
import { useJobRecommendations } from '@/hooks/useJobRecommendations';
import { RecommendedJobsCard } from '@/components/RecommendedJobsCard';
import { JobOffer } from '@/types'; // Se asume que JobOffer está definido en @/types

interface RecommendationsPanelProps {
  userId?: string;
  jobs: JobOffer[];
  onSaveJob?: (jobId: string) => void;
  onNavigateToJob?: (jobId: string) => void;
  savedJobIds?: Set<string>;
  matchThreshold?: number;
}

/**
 * Panel que muestra ofertas de empleo recomendadas basadas en preferencias del usuario
 * Usa algoritmo de matching inteligente
 */
export const RecommendationsPanel: FC<RecommendationsPanelProps> = ({
  userId,
  jobs,
  onSaveJob,
  onNavigateToJob,
  savedJobIds = new Set(),
  matchThreshold = 0.5,
}) => {
  const { recommendedJobs, scores, loading, error } = useJobRecommendations(
    userId,
    jobs,
    matchThreshold
  );
  const [selectedTab, setSelectedTab] = useState<'recommendations' | 'allJobs'>('recommendations');

  // Mostrar recomendaciones o todos los empleos
  const displayedJobs: JobOffer[] = selectedTab === 'recommendations' ? recommendedJobs : jobs;
  const hasRecommendations = recommendedJobs.length > 0;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <Loader className="animate-spin text-blue-600 mb-2" size={32} />
        <p className="text-gray-600">Analizando ofertas para ti...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
        <p className="font-semibold">Error al cargar recomendaciones</p>
        <p className="text-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header con info del sistema */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <Brain className="text-blue-600 flex-shrink-0 mt-1" size={20} />
          <div>
            <h3 className="font-semibold text-gray-900">Sistema de Recomendaciones IA</h3>
            <p className="text-sm text-gray-600 mt-1">
              {hasRecommendations
                ? `Encontramos ${recommendedJobs.length} ofertas que coinciden bien con tus preferencias`
                : 'Completa tus preferencias para obtener recomendaciones personalizadas'}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs para cambiar entre recomendaciones y todos los empleos */}
      {hasRecommendations && (
        <div className="flex gap-2 border-b border-gray-200">
          <button
            onClick={() => setSelectedTab('recommendations')}
            className={`px-4 py-2 font-medium text-sm transition-colors ${
              selectedTab === 'recommendations'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <TrendingUp size={16} className="inline mr-2" />
            Recomendaciones ({recommendedJobs.length})
          </button>
          <button
            onClick={() => setSelectedTab('allJobs')}
            className={`px-4 py-2 font-medium text-sm transition-colors ${
              selectedTab === 'allJobs'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Todas las ofertas ({jobs.length})
          </button>
        </div>
      )}

      {/* Grid de empleos */}
      {displayedJobs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayedJobs.map((job) => {
            const matchScore = selectedTab === 'recommendations' ? scores[job.id] || 0 : 0;

            return (
              <div key={job.id} className={selectedTab === 'recommendations' ? 'relative' : ''}>
                {/* Mostrar score solo para recomendaciones */}
                {selectedTab === 'recommendations' && matchScore > 0 && (
                  <div className="absolute -top-2 -right-2 z-10">
                    <div className="bg-gradient-to-r from-green-400 to-blue-500 text-white rounded-full w-12 h-12 flex items-center justify-center text-xs font-bold shadow-lg">
                      {Math.round(matchScore * 100)}%
                    </div>
                  </div>
                )}

                <RecommendedJobsCard
                  title={job.title}
                  company={job.company}
                  location={job.location || 'Sin ubicación'}
                  salary={job.salary}
                  matchScore={matchScore}
                  jobUrl={job.jobUrl}
                  isSaved={savedJobIds.has(job.id)}
                  onSave={() => onSaveJob?.(job.id)}
                  onApplyClick={() => onNavigateToJob?.(job.id)}
                />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-12">
          <TrendingUp className="mx-auto text-gray-300 mb-3" size={48} />
          <p className="text-gray-600 font-medium">
            {selectedTab === 'recommendations'
              ? 'No hay recomendaciones disponibles en este momento'
              : 'No hay ofertas disponibles'}
          </p>
          <p className="text-sm text-gray-500 mt-1">
            {selectedTab === 'recommendations' && 'Intenta ajustar tus preferencias'}
          </p>
        </div>
      )}

      {/* Match Tips */}
      {selectedTab === 'recommendations' && hasRecommendations && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-6">
          <h4 className="font-semibold text-gray-900 mb-2">💡 Sobre el Score de Matching</h4>
          <ul className="text-sm text-gray-700 space-y-1">
            <li>
              🟢 <span className="font-medium">&gt;80%:</span> Excelente coincidencia - Muy
              recomendado
            </li>
            <li>
              🔵 <span className="font-medium">60-80%:</span> Buena coincidencia - Considéralo
            </li>
            <li>
              🟡 <span className="font-medium">40-60%:</span> Coincidencia parcial - Podría ser
              interesante
            </li>
            <li>
              🟠 <span className="font-medium">&lt;40%:</span> Baja coincidencia - Menos relevante
            </li>
          </ul>
        </div>
      )}
    </div>
  );
};
