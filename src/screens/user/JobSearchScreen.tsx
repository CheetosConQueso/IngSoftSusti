// old path: src/screens/student/JobSearchScreen.tsx
// new path: src/screens/user/JobSearchScreen.tsx
// Comentario: El archivo ha sido movido a la nueva carpeta 'user'.
// Se ha actualizado para usar 'jobService' en lugar de 'jobStorageService'.

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/auth/AuthContext'; // Importar el hook de autenticación
import { Search, Briefcase, Mail } from 'lucide-react';
import type { JobListing } from '@/firebase/firebase';
import { jobService } from '@/services/jobService';
import emailNotificationService from '@/services/emailNotificationService'; // Mantenemos para enviar email
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import JobCard from '@/components/ui/JobCard';

const JobSearchScreen: React.FC = () => {
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [loading, setLoading] = useState(false);
  // Usamos un Map para asociar el ID del trabajo (job.id) con el ID del documento guardado (savedJob.id)
  const [savedJobsMap, setSavedJobsMap] = useState<Map<string, string>>(new Map());
  const [selectedJobs, setSelectedJobs] = useState<Set<string>>(new Set());
  const [emailSent, setEmailSent] = useState(false);

  // Usamos el hook para obtener el estado de autenticación del usuario.
  const { user } = useAuth();



  useEffect(() => {
    if (!user?.uid) {
      // Si no hay usuario, es posible que queramos limpiar la lista o no hacer nada.
      setJobs([]);
      setSavedJobsMap(new Map());
      return;
    }

    const loadInitialData = async () => {
      try {
        // Cargar trabajos guardados
        const saved = await jobService.getSavedJobs(user.uid);
        const newMap = new Map(saved.map((s) => [s.jobId, s.id]));
        setSavedJobsMap(newMap);
        await handleSearch();
      } catch (error) {
        console.error('Error cargando ofertas guardadas:', error);
      }
    };

    void loadInitialData();
    // La dependencia [user?.uid] asegura que esto se ejecute cuando el usuario inicie sesión
    // y cada vez que este componente se monte con un usuario válido.

  }, [user?.uid]);

  const handleSearch = async (event?: React.FormEvent) => {
    if (event) event.preventDefault(); // Prevenir recarga de página si viene de un form
    setLoading(true);
    try {
      // Llamamos a nuestro nuevo backend.
      // Ahora usamos jobService para buscar directamente en Firestore
      const results = await jobService.searchJobs({
        keyword: query,
        location: location,
      });
      setJobs(results);
    } catch (error) {
      console.error('Error en búsqueda:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveJob = async (job: JobListing) => {
    if (!user?.uid) {
      alert('Por favor, inicia sesión para guardar ofertas.');
      return;
    }

    const isSaved = savedJobsMap.has(job.id);

    // Actualizamos el estado local de forma optimista para una UI más rápida
    const newMap = new Map(savedJobsMap);

    try {
      if (isSaved) {
        const savedJobId = savedJobsMap.get(job.id)!;
        newMap.delete(job.id);
        setSavedJobsMap(newMap); // Actualización optimista
        await jobService.removeSavedJob(savedJobId, user.uid);
      } else {
        const savedJobId = await jobService.saveJob(job, user.uid);
        newMap.set(job.id, savedJobId);
        setSavedJobsMap(newMap); // Actualización optimista
      }
    } catch (error) {
      console.error('Error al actualizar la oferta guardada:', error);
      // Si hay un error, revertimos el estado al original
      setSavedJobsMap(savedJobsMap);
      alert('Ocurrió un error. Por favor, inténtalo de nuevo.');
    }
  };

  const handleSelectJob = (jobId: string) => {
    const newSelection = new Set(selectedJobs);
    if (newSelection.has(jobId)) {
      newSelection.delete(jobId);
    } else {
      newSelection.add(jobId);
    }
    setSelectedJobs(newSelection);
  };

  const handleSendEmail = async () => {
    if (!user?.email) {
      alert('No se pudo encontrar tu dirección de email para enviar el correo.');
      return;
    }

    try {
      setLoading(true);
      const jobsToSend = jobs.filter((j) => selectedJobs.has(j.id));

      if (jobsToSend.length === 0) {
        alert('Por favor selecciona al menos una oferta');
        return;
      }

      const result = await emailNotificationService.sendJobNotification(
        user.email,
        jobsToSend,
        'Usuario'
      );

      if (result.success) {
        setEmailSent(true);
        setSelectedJobs(new Set());
        setTimeout(() => setEmailSent(false), 3000);
      } else {
        alert('Error al enviar email: ' + result.error);
      }
    } catch (error) {
      console.error('Error enviando email:', error);
    } finally {
      setLoading(false);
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
        <form onSubmit={handleSearch} className="bg-white rounded-lg shadow-md p-6 mb-8">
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
              <Button type="submit" isLoading={loading} className="w-full" fullWidth={true}>
                <Search size={18} className="mr-2" />
                Buscar
              </Button>
            </div>
          </div>
        </form>

        {/* Action Bar */}
        {selectedJobs.size > 0 && (
          <div className="bg-blue-100 border border-blue-300 rounded-lg p-4 mb-6 flex justify-between items-center">
            <div className="flex items-center gap-3">
              <span className="font-semibold text-blue-900">
                {selectedJobs.size} oferta{selectedJobs.size !== 1 ? 's' : ''} seleccionada
                {selectedJobs.size !== 1 ? 's' : ''}
              </span>
            </div>
            <Button
              onClick={handleSendEmail}
              isLoading={loading}
              className="bg-green-600 hover:bg-green-700"
            >
              <Mail size={18} className="mr-2" />
              Enviar por Email
            </Button>
          </div>
        )}

        {/* Success Message */}
        {emailSent && (
          <div className="bg-green-100 border border-green-300 text-green-800 px-4 py-3 rounded-lg mb-6">
            ✅ Email enviado exitosamente con {selectedJobs.size} oferta
            {selectedJobs.size !== 1 ? 's' : ''}
          </div>
        )}

        {/* Jobs List */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {jobs.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              isSaved={savedJobsMap.has(job.id)}
              onSaveToggle={() => handleSaveJob(job)}
              isSelected={selectedJobs.has(job.id)}
              onSelectToggle={() => handleSelectJob(job.id)}
              showSelection={true}
            />
          ))}
        </div>

        {/* Empty State */}
        {!loading && jobs.length === 0 && (
          <div className="text-center py-16">
            <Briefcase size={48} className="mx-auto text-gray-300 mb-4" />
            <p className="text-gray-500 text-lg">
              No se encontraron ofertas. Intenta con otros criterios de búsqueda.
            </p>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="text-center py-16">
            <div className="inline-flex items-center gap-2">
              <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full"></div>
              <span className="text-gray-600">Buscando ofertas...</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default JobSearchScreen;
