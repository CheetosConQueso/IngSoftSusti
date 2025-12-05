import React from 'react';
import { Briefcase, MapPin, DollarSign, Bookmark } from 'lucide-react';
import { JobOffer } from '../types';
import { useJobs } from '../context/JobContext';

interface JobCardProps {
  job: JobOffer;
  isSaved?: boolean;
}

const JobCard: React.FC<JobCardProps> = ({ job }) => {
  const { toggleSaveJob, savedJobs } = useJobs();
  const isCurrentlySaved = savedJobs.includes(job.id);

  let tagColor = 'bg-gray-100 text-gray-700';
  if (job.contractType === 'Full-time') tagColor = 'bg-blue-100 text-blue-700';
  else if (job.contractType === 'Contract')
    tagColor = 'bg-green-100 text-green-700';
  else if (job.contractType === 'Internship')
    tagColor = 'bg-orange-100 text-orange-700';

  const formatSalary = (min: number, max: number) => {
    const format = (n: number) =>
      new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 0,
      }).format(n);
    return `${format(min)} - ${format(max)}`;
  };

  const handleSaveToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleSaveJob(job.id);
  };

  return (
    <div
      className="bg-white p-6 rounded-2xl shadow-xl shadow-gray-200/50 hover:shadow-2xl transition-all duration-300 border border-gray-100 mb-4 cursor-pointer flex flex-col"
      onClick={() => console.log(`Navegar a detalles de: ${job.title}`)}
    >
      <div className="flex justify-between items-start mb-3">
        <h3 className="text-xl font-extrabold text-gray-900 leading-snug">
          {job.title}
        </h3>
        <button
          className={`p-2 rounded-full transition-colors shrink-0 ${
            isCurrentlySaved
              ? 'bg-red-50 text-red-600 hover:bg-red-100'
              : 'text-gray-400 hover:text-red-500 hover:bg-gray-50'
          }`}
          onClick={handleSaveToggle}
          aria-label={
            isCurrentlySaved ? 'Eliminar de Guardados' : 'Guardar Empleo'
          }
        >
          <Bookmark
            size={20}
            fill={isCurrentlySaved ? 'currentColor' : 'none'}
            strokeWidth={2.5}
          />
        </button>
      </div>

      <p className="text-blue-600 font-medium mb-3 hover:underline">
        {job.companyName}
      </p>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-gray-500 mb-4 border-b pb-4 border-gray-100">
        <span className="flex items-center">
          <MapPin size={16} className="mr-1 text-gray-400" />
          {job.location}
        </span>
        <span className="flex items-center">
          <DollarSign size={16} className="mr-1 text-gray-400" />
          {formatSalary(job.salaryMin, job.salaryMax)}
        </span>
        <span
          className={`text-xs font-bold px-3 py-1 rounded-full ${tagColor}`}
        >
          {job.contractType}
        </span>
        {job.postedAt && (
          <span className="text-xs text-gray-400 ml-auto hidden sm:block">
            Publicado: {new Date(job.postedAt).toLocaleDateString()}
          </span>
        )}
      </div>

      <p className="text-gray-700 text-sm line-clamp-3 mb-4 flex-1">
        {job.description}
      </p>

      <div className="flex flex-wrap gap-2 pt-2">
        {job.tags.slice(0, 3).map((tag, index) => (
          <span
            key={index}
            className="text-xs text-gray-500 bg-gray-100 px-3 py-1 rounded-full"
          >
            {tag}
          </span>
        ))}
        {job.tags.length > 3 && (
          <span className="text-xs text-gray-400 px-3 py-1 rounded-full bg-gray-50">
            +{job.tags.length - 3}
          </span>
        )}
      </div>
    </div>
  );
};

export default JobCard;
