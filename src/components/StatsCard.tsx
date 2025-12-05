import React from 'react';
import { JobReport } from '../types';
import { DollarSign, Briefcase, TrendingUp, Code } from 'lucide-react';

interface StatsCardProps {
  report: JobReport;
}

const StatItem: React.FC<{
  icon: React.ElementType;
  title: string;
  value: string;
  color: string;
}> = ({ icon: Icon, title, value, color }) => (
  <div className="bg-white p-5 rounded-xl shadow-lg border border-gray-100 flex items-center justify-between">
    <div>
      <p className="text-sm font-medium text-gray-500">{title}</p>
      <h3 className={`text-2xl font-extrabold mt-1 ${color}`}>{value}</h3>
    </div>
    <div className={`p-3 rounded-full ${color}/10`}>
      <Icon size={24} className={color} />
    </div>
  </div>
);

const StatsCard: React.FC<StatsCardProps> = ({ report }) => {
  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('es-CL', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
    }).format(amount);
  const fullTimeJobs = report.jobsBySource.find((s) => s.source === 'Publicado')?.count || 0;
  const publishedPercentage =
    report.totalJobs > 0 ? ((fullTimeJobs / report.totalJobs) * 100).toFixed(1) : '0';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <StatItem
          title="Ofertas Totales Activas"
          value={report.totalJobs.toString()}
          icon={Briefcase}
          color="text-blue-600"
        />
        <StatItem
          title="Salario Promedio Estimado"
          value={formatCurrency(report.avgSalary)}
          icon={DollarSign}
          color="text-green-600"
        />
      </div>
      <div className="bg-white p-6 rounded-2xl shadow-xl border border-gray-100">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-bold text-gray-800 flex items-center">
            <Code size={20} className="mr-2 text-purple-600" /> Top 5 Habilidades
          </h3>
          <span className="text-sm font-medium text-gray-500">Demanda</span>
        </div>
        <ul className="space-y-3">
          {report.topSkills.map((skill, index) => (
            <li
              key={index}
              className="flex justify-between items-center border-b border-gray-50/50 pb-2 last:border-b-0"
            >
              <span className="font-medium text-gray-700">
                {index + 1}. {skill.name}
              </span>
              <span className="text-sm font-bold text-purple-600 bg-purple-50 px-3 py-1 rounded-full">
                {skill.count}
              </span>
            </li>
          ))}
          {report.topSkills.length === 0 && (
            <li className="text-center text-gray-400 py-3">
              No hay datos de habilidades disponibles.
            </li>
          )}
        </ul>
      </div>
      <div className="bg-white p-6 rounded-2xl shadow-xl border border-gray-100">
        <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
          <TrendingUp size={20} className="mr-2 text-orange-600" /> Distribución de Fuente
        </h3>
        <div className="h-48 bg-gray-50 rounded-lg p-4 flex flex-col justify-end overflow-hidden border border-dashed border-gray-200">
          <p className="text-sm font-medium text-gray-500 mb-2">
            Porcentaje de Publicaciones Propias
          </p>
          <div className="w-full bg-gray-200 rounded-full h-4 mb-2">
            <div
              className="bg-orange-500 h-4 rounded-full transition-all duration-500"
              style={{ width: `${publishedPercentage}%` }}
              title={`${publishedPercentage}% de los trabajos son publicaciones propias.`}
            ></div>
          </div>
          <p className="text-xs text-gray-700 font-bold">
            {publishedPercentage}% - Publicaciones Directas
          </p>
          <p className="text-xs text-gray-500">
            {(100 - parseFloat(publishedPercentage)).toFixed(1)}% - Fuentes Externas
          </p>
        </div>
      </div>
    </div>
  );
};

export default StatsCard;
