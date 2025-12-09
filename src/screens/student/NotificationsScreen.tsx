import React from 'react';
import { useJobs } from '@/context/JobContext';
import { JobOffer } from '@/types';

const NotificationsScreen: React.FC = () => {
  const { savedJobs, jobs } = useJobs();

  const savedJobItems = savedJobs
    .map((id) => jobs.find((j) => j.id === id))
    .filter(Boolean) as JobOffer[];

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Notificaciones</h1>
      <p className="text-gray-600 mb-6">
        Últimas notificaciones sobre tus guardados y avisos relevantes.
      </p>

      <div className="space-y-4 max-w-3xl">
        {savedJobItems.length === 0 ? (
          <div className="text-gray-600">
            Aún no tienes ofertas guardadas. Guarda una oferta para recibir notificaciones
            relacionadas.
          </div>
        ) : (
          savedJobItems.map((job) => (
            <div key={job.id} className="bg-white p-4 rounded-lg border">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold">Guardado: {job.title}</p>
                  <p className="text-sm text-gray-600">
                    {job.companyName} • {job.location}
                  </p>
                </div>
                <div className="text-sm text-gray-500">Hace poco</div>
              </div>
              <p className="text-gray-700 mt-3 text-sm line-clamp-2">{job.description}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default NotificationsScreen;
