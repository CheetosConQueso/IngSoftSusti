// old path: src/screens/student/JobSearchScreen.tsx
// new path: src/screens/user/JobSearchScreen.tsx
// Comentario: El archivo ha sido movido a la nueva carpeta 'user'.
// Se ha actualizado para usar 'jobService' en lugar de 'jobStorageService'.

import React, { useState, useEffect, useCallback } from 'react';
import { Search, Briefcase} from 'lucide-react';
import type { JobListing } from '@/firebase/firebase';
import { jobService } from '@/services/jobService';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import JobCard from '@/components/ui/JobCard';
import { useAuth } from '@/auth/AuthContext'; // Importar el hook de autenticación
import { DocumentSnapshot } from 'firebase/firestore';
import LoadingSpinner from '@/components/ui/LoadingSpinner';

const JobSearchScreen: React.FC = () => {
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lastVisible, setLastVisible] = useState<DocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(true);
  // Usamos un Map para asociar el ID del trabajo (job.id) con el ID del documento guardado (savedJob.id)
  const [savedJobsMap, setSavedJobsMap] = useState<Map<string, string>>(new Map());

  // Usamos el hook para obtener el estado de autenticación del usuario.
  const { currentUserSession } = useAuth();
  const PAGE_SIZE = 20;

  useEffect(() => {
    if (!currentUserSession?.uid) {
      // Si no hay usuario, es posible que queramos limpiar la lista o no hacer nada.
      setJobs([]);
      setSavedJobsMap(new Map());
      return;
    }

    const loadSavedJobs = async () => {
      try {
        // Cargar trabajos guardados
        const saved = await jobService.getSavedJobs(currentUserSession.uid);
        const newMap = new Map(saved.map((s) => [s.jobId, s.id]));
        setSavedJobsMap(newMap);
      } catch (error) {
        console.error('Error cargando ofertas guardadas:', error);
      }
    };

    void loadSavedJobs();
    // La dependencia [user?.uid] asegura que esto se ejecute cuando el usuario inicie sesión
    // y cada vez que este componente se monte con un usuario válido.
  }, [currentUserSession?.uid]);

  const fetchJobs = useCallback(async (isNewSearch: boolean) => {
    if (isNewSearch) {
      setLoading(true);
      setJobs([]);
      setLastVisible(null);
      setHasMore(true);
    } else {
      setLoadingMore(true);
    }

    try {
      const result = await jobService.searchJobs(
        { keyword: query, location: location },
        PAGE_SIZE,
        isNewSearch ? null : lastVisible
      );

      if (result.jobs.length < PAGE_SIZE) {
        setHasMore(false);
      }

      setJobs((prevJobs) => (isNewSearch ? result.jobs : [...prevJobs, ...result.jobs]));
      setLastVisible(result.lastVisible);
    } catch (error) {
      console.error("Error al buscar trabajos:", error);
      setHasMore(false);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [query, location, lastVisible]);

  // Efecto para la búsqueda inicial y cuando cambia el término de búsqueda
  useEffect(() => {
    const handler = setTimeout(() => {
      void fetchJobs(true); // `true` indica que es una nueva búsqueda
    }, 500); // Debounce para no buscar en cada pulsación

    return () => {
      clearTimeout(handler);
    };
  }, [query, location]); // Se ejecuta cuando query o location cambian

  const handleSaveJob = async (job: JobListing) => {
    if (!currentUserSession?.uid) {
      alert('Por favor, inicia sesión para guardar ofertas.');
      return;
    }

    const isSaved = savedJobsMap.has(job.id);

    try {
      if (isSaved) {
        const savedJobId = savedJobsMap.get(job.id)!;
        // Actualización optimista
        setSavedJobsMap((prevMap) => {
          const newMap = new Map(prevMap);
          newMap.delete(job.id);
          return newMap;
        });
        await jobService.removeSavedJob(savedJobId, currentUserSession.uid);
      } else {
        const savedJobId = await jobService.saveJob(job, currentUserSession.uid);
        // Actualización optimista
        setSavedJobsMap((prevMap) => {
          const newMap = new Map(prevMap);
          newMap.set(job.id, savedJobId);
          return newMap;
        });
      }
    } catch (error) {
      console.error('Error al actualizar la oferta guardada:', error);
      // En caso de error, recargamos los trabajos guardados para asegurar la consistencia
      if (currentUserSession?.uid) {
        const saved = await jobService.getSavedJobs(currentUserSession.uid);
        setSavedJobsMap(new Map(saved.map((s) => [s.jobId, s.id])));
      }
      alert('Ocurrió un error. Por favor, inténtalo de nuevo.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">🔍 Encuentra tu Próximo Empleo</h1>
          <p className="text-gray-600">
            Busca en cientos de ofertas de empleo reales adaptadas a ti
          </p>
        </div>

        {/* Search Bar */}
        <form onSubmit={(e) => { e.preventDefault(); void fetchJobs(true); }} className="bg-white rounded-lg shadow-md p-6 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Puesto/Habilidad
              </label>
              <Input
                type="text"
                placeholder="ej: Frontend Developer, Data Science"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Ubicación</label>
              <Input
                type="text"
                placeholder="ej: remote, New York, Barcelona"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" isLoading={loading && !loadingMore} className="w-full" fullWidth={true}>
                <Search size={18} className="mr-2" />
                Buscar
              </Button>
            </div>
          </div>
        </form>

        {/* Jobs List */}
        {loading && jobs.length === 0 ? (
          <div className="text-center py-16">
            <LoadingSpinner />
          </div>
        ) : !loading && jobs.length === 0 ? (
          <div className="text-center py-16">
            <Briefcase size={48} className="mx-auto text-gray-300 mb-4" />
            <p className="text-gray-500 text-lg">
              No se encontraron ofertas. Intenta con otros criterios de búsqueda.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {jobs.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                isSaved={savedJobsMap.has(job.id)}
                onSaveToggle={() => handleSaveJob(job)}
                showSelection={false}
              />
            ))}
          </div>
        )}

        {/* Load More Button */}
        {!loading && hasMore && (
          <div className="text-center mt-8">
            <Button onClick={() => void fetchJobs(false)} isLoading={loadingMore}>
              Cargar más
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default JobSearchScreen;
