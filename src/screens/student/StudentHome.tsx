import React, { useEffect, useState } from 'react';
import { useJobs } from '@/context/JobContext';
import JobCard from '@/components/JobCard';

const StudentHome: React.FC = () => {
  const { jobs, isJobsLoading, fetchJobs, currentFilters, setSearchFilters, savedJobs } = useJobs();
  const [keyword, setKeyword] = useState(currentFilters.keyword || '');
  const [location, setLocation] = useState(currentFilters.location || '');

  useEffect(() => {
    fetchJobs(currentFilters);
  }, []);

  const onSearch = () => {
    setSearchFilters({ keyword, location });
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Explorar Ofertas</h1>
          <p className="text-gray-600">Encuentra empleos recomendados según tus preferencias.</p>
        </div>
        <div className="text-sm text-gray-600">
          Guardados: <span className="font-medium">{savedJobs.length}</span>
        </div>
      </div>

      <div className="bg-white p-4 rounded-lg mb-6 flex gap-3">
        <input
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="Buscar por palabra clave, empresa o puesto"
          className="flex-1 p-3 border border-gray-200 rounded-lg"
        />
        <input
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Ubicación (ej: Remoto, Santiago)"
          className="w-48 p-3 border border-gray-200 rounded-lg"
        />
        <button onClick={onSearch} className="px-4 py-2 bg-blue-600 text-white rounded-lg">
          Buscar
        </button>
      </div>

      <div>
        {isJobsLoading ? (
          <div className="flex items-center justify-center p-12">
            <svg
              className="animate-spin h-8 w-8 text-blue-600"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              ></circle>
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              ></path>
            </svg>
          </div>
        ) : jobs.length === 0 ? (
          <div className="text-center p-12 text-gray-600">
            No se encontraron ofertas que coincidan. Intenta con otros filtros.
          </div>
        ) : (
          <div>
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default StudentHome;
