import React from 'react';
import { useJobs } from '@/context/JobContext';
import JobCard from '@/components/JobCard';
import { JobOffer } from '@/types';

const GuardadoScreen: React.FC = () => {
  const { savedJobs, jobs } = useJobs();
  const savedList = savedJobs.map((id) => jobs.find((j) => j.id === id)).filter(Boolean) as JobOffer[];

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold">Guardados</h1>
        <p className="text-sm text-gray-600">{savedList.length} guardados</p>
      </div>
      {savedList.length === 0 ? (
        <div className="text-gray-600">
          No hay ofertas guardadas. Guarda una oferta desde la lista para verla aquí.
        </div>
      ) : (
        <div className="space-y-4">
          {savedList.map((job) => (
            <JobCard key={job.id} job={job} />
          ))}
        </div>
      )}
    </div>
  );
};

export default GuardadoScreen;
