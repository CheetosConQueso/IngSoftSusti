import React, { useState, useEffect } from 'react';
import {
  Search,
  Briefcase,
  MapPin,
  DollarSign,
  Clock,
  Bookmark,
  Mail,
} from 'lucide-react';
import { JobListing } from '@/firebase/firebase';
import { jobService, MatchingJobResult, CTSJob } from '@/services/jobService'; // Importamos el nuevo servicio y tipos
import emailNotificationService from '@/services/emailNotificationService'; // Mantenemos para enviar email
import jobStorageService from '@/services/jobStorageService'; // Mantenemos para guardar ofertas
import Button from '@/components/Button';
import Input from '@/components/Input';

interface JobSearchScreenProps {
  userEmail?: string;
}

// Helper function to parse compensation from CTSJob to JobListing salary format
const parseCTSSalary = (compensationInfo: CTSJob['compensationInfo']): JobListing['salary'] | undefined => {
  if (!compensationInfo?.entries || compensationInfo.entries.length === 0) {
    return undefined;
  }

  // Simplified parsing, assuming we only care about the first BASE entry
  // Assuming 1 corresponds to BASE type from protos.google.cloud.talent.v4.CompensationInfo.CompensationType
  const baseCompensationEntry = compensationInfo.entries.find(
    (entry) => entry?.type === 1
  );

  if (!baseCompensationEntry) return undefined;

  let min = 0;
  let max = 0;
  let currency = '';

  if (baseCompensationEntry.range) {
    min = (baseCompensationEntry.range.minCompensation?.units || 0) + (baseCompensationEntry.range.minCompensation?.nanos || 0) / 1e9;
    max = (baseCompensationEntry.range.maxCompensation?.units || 0) + (baseCompensationEntry.range.maxCompensation?.nanos || 0) / 1e9;
    currency = baseCompensationEntry.range.minCompensation?.currencyCode || baseCompensationEntry.range.maxCompensation?.currencyCode || '';
  } else if (baseCompensationEntry.amount) {
    min = (baseCompensationEntry.amount.units || 0) + (baseCompensationEntry.amount.nanos || 0) / 1e9;
    max = min; // If only amount is provided, min and max are the same
    currency = baseCompensationEntry.amount.currencyCode || '';
  }

  // Ensure currency is a non-empty string if salary is present
  if ((min > 0 || max > 0) && !currency) {
    currency = 'USD'; // Default to USD if not specified but salary exists
  }

  if (min === 0 && max === 0) return undefined;

  return { min, max, currency };
};

const JobSearchScreen: React.FC<JobSearchScreenProps> = ({ userEmail = 'user@example.com' }) => {
  // SOLUCIÓN: Inicializar los estados como cadenas vacías.
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [loading, setLoading] = useState(false);
  const [savedJobIds, setSavedJobIds] = useState<Set<string>>(new Set());
  const [selectedJobs, setSelectedJobs] = useState<Set<string>>(new Set());
  const [emailSent, setEmailSent] = useState(false);

  // Cargar ofertas iniciales
  useEffect(() => {
    // Se define una función asíncrona dentro del efecto para poder usar await
    // y se invoca inmediatamente. Esto evita "promesas flotantes" y es una
    // práctica recomendada por React.
    const initialSearch = async () => {
      await handleSearch();
    };
    void initialSearch();
  }, []);

  // Cargar ofertas guardadas del usuario
  useEffect(() => {
    const loadSaved = async () => {
      try {
        const saved = await jobStorageService.getSavedJobs(userEmail);
        const ids = new Set(saved.map((s) => s.jobId));
        setSavedJobIds(ids);
      } catch (error) {
        console.error('Error cargando ofertas guardadas:', error);
      }
    };

    loadSaved();
  }, [userEmail]);

  const handleSearch = async (event?: React.FormEvent) => {
    if (event) event.preventDefault(); // Prevenir recarga de página si viene de un form
    setLoading(true);
    try {
      // Combinamos los campos de búsqueda. Si ambos están vacíos, la cadena será vacía.
      const combinedSearchTerm = [query, location].filter(Boolean).join(' ');

      // Llamamos a nuestro nuevo backend.
      const results = await jobService.search(combinedSearchTerm);

      // Mapeamos la respuesta de la API (formato Cloud Talent Solution)
      // al formato que el componente espera (JobListing).
      const mappedJobs: JobListing[] = (results.matchingJobs || [])
        .map((result: MatchingJobResult) => { // Explicitly type result
          const job = result.job;
          if (!job) return null; // Filter out results without a job object

          const postedAtDate = job.postingPublishTime?.seconds
            ? new Date(job.postingPublishTime.seconds * 1000)
            : new Date();

          const salary = parseCTSSalary(job.compensationInfo);

          return {
            id: job.name || job.requisitionId || 'unknown-id', // Use name or requisitionId for ID
          title: job.title || 'Sin Título',
          company: job.companyDisplayName || 'Empresa Desconocida',
          location: job.addresses?.[0] || 'Ubicación no especificada',
          description: job.description || '',
          jobUrl: job.applicationInfo?.uris?.[0] || '#',
            postedAt: postedAtDate,
            skills: job.customAttributes?.skills?.stringValues?.values || [],
            salary: salary,
          } as JobListing;
        })
        .filter((j): j is JobListing => j !== null); // Filter out nulls
      setJobs(mappedJobs);
    } catch (error) {
      console.error('Error en búsqueda:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveJob = async (job: JobListing) => {
    try {
      // Si ya está guardada, eliminarla de Firestore y del estado
      if (savedJobIds.has(job.id)) {
        try {
          const saved = await jobStorageService.getSavedJobs(userEmail);
          const found = saved.find((s) => s.jobId === job.id);
          if (found) {
            await jobStorageService.removeSavedJob(found.id, userEmail);
          }
        } catch (err) {
          console.warn('No se pudo eliminar en backend, se actualizará UI de todos modos', err);
        }

        const newSet = new Set(savedJobIds);
        newSet.delete(job.id);
        setSavedJobIds(newSet);
      } else {
        // Guardar en Firestore
        try {
          await jobStorageService.saveJob(job, userEmail);
        } catch (err) {
          console.warn('Error guardando en backend, actualizando UI local igualmente', err);
        }

        const newSet = new Set(savedJobIds);
        newSet.add(job.id);
        setSavedJobIds(newSet);
      }
    } catch (error) {
      console.error('Error guardando oferta:', error);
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
    try {
      setLoading(true);
      const jobsToSend = jobs.filter((j) => selectedJobs.has(j.id));

      if (jobsToSend.length === 0) {
        alert('Por favor selecciona al menos una oferta');
        return;
      }

      const result = await emailNotificationService.sendJobNotification(
        userEmail,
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

  const formatSalary = (salary?: { min: number; max: number; currency: string }) => {
    if (!salary) return 'Salario no especificado';
    return `$${Math.round(salary.min / 1000)}k - $${Math.round(salary.max / 1000)}k ${
      salary.currency
    }`;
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
              <Button
                type="submit"
                isLoading={loading}
                className="w-full"
                fullWidth={true}
              >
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
            <div
              key={job.id}
              className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow overflow-hidden border border-gray-200"
            >
              {/* Card Header */}
              <div className="p-5 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50">
                <div className="flex justify-between items-start gap-2 mb-2">
                  <div className="flex-1">
                    <h3 className="font-bold text-gray-900 text-base line-clamp-2">{job.title}</h3>
                    <p className="text-sm text-gray-600 font-medium">{job.company}</p>
                  </div>
                  <button
                    onClick={() => handleSaveJob(job)}
                    className={`flex-shrink-0 p-2 rounded-lg transition-colors ${
                      savedJobIds.has(job.id)
                        ? 'bg-red-100 text-red-600'
                        : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
                    }`}
                    title={savedJobIds.has(job.id) ? 'Quitar de guardados' : 'Guardar'}
                  >
                    <Bookmark size={18} fill={savedJobIds.has(job.id) ? 'currentColor' : 'none'} />
                  </button>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-5 space-y-4">
                {/* Location & Salary */}
                <div className="space-y-2">
                  <div className="flex items-center text-gray-600 text-sm">
                    <MapPin size={16} className="mr-2 text-blue-600" />
                    {job.location}
                  </div>
                  {job.salary && (
                    <div className="flex items-center text-gray-600 text-sm font-medium">
                      <DollarSign size={16} className="mr-2 text-green-600" />
                      {formatSalary(job.salary)}
                    </div>
                  )}
                  {job.postedAt && (
                    <div className="flex items-center text-gray-500 text-sm">
                      <Clock size={16} className="mr-2" />
                      Hace{' '}
                      {Math.floor(
                        (Date.now() - job.postedAt.getTime()) / (1000 * 60 * 60 * 24)
                      )}{' '}
                      días
                    </div>
                  )}
                </div>

                {/* Description */}
                {job.description && (
                  <p className="text-gray-600 text-sm line-clamp-3">{job.description}</p>
                )}

                {/* Skills */}
                {job.skills && job.skills.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {job.skills.slice(0, 3).map((skill) => (
                      <span
                        key={skill}
                        className="inline-block bg-blue-100 text-blue-700 text-xs font-medium px-2 py-1 rounded"
                      >
                        {skill}
                      </span>
                    ))}
                    {job.skills.length > 3 && (
                      <span className="inline-block text-gray-500 text-xs px-2 py-1">
                        +{job.skills.length - 3}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Card Footer */}
              <div className="p-5 bg-gray-50 border-t border-gray-200 flex gap-2">
                <input
                  type="checkbox"
                  checked={selectedJobs.has(job.id)}
                  onChange={() => handleSelectJob(job.id)}
                  className="w-4 h-4 rounded border-gray-300 text-blue-600 cursor-pointer"
                />
                <Button
                  onClick={() => window.open(job.jobUrl, '_blank')}
                  className="flex-1 text-center"
                  fullWidth={true}
                >
                  Ver Oferta →
                </Button>
              </div>
            </div>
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
