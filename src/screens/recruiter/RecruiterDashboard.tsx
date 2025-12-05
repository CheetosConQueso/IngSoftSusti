import { useState } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Eye,
  Users,
  Briefcase,
  TrendingUp,
  MessageSquare,
  ChevronDown,
  X,
  Save,
} from 'lucide-react';

interface JobPosting {
  id: string;
  title: string;
  company: string;
  location: string;
  salary: { min: number; max: number };
  description: string;
  requirements: string[];
  postedDate: Date;
  views: number;
  applications: number;
  status: 'active' | 'closed' | 'draft';
}

interface Application {
  id: string;
  jobId: string;
  candidateName: string;
  candidateEmail: string;
  appliedDate: Date;
  status: 'pending' | 'reviewed' | 'interview' | 'rejected' | 'hired';
  resume: string;
}
const RecruiterDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'overview' | 'jobs' | 'applications'>('overview');
  const [showNewJobModal, setShowNewJobModal] = useState(false);
  const [editingJob, setEditingJob] = useState<JobPosting | null>(null);

  const [jobs, setJobs] = useState<JobPosting[]>([
    {
      id: '1',
      title: 'Senior React Developer',
      company: 'Tech Corp',
      location: 'Madrid, España',
      salary: { min: 50000, max: 70000 },
      description: 'Buscamos un Senior React Developer con experiencia en proyectos grandes...',
      requirements: ['React', 'TypeScript', '5+ años experiencia'],
      postedDate: new Date('2024-01-15'),
      views: 145,
      applications: 12,
      status: 'active',
    },
    {
      id: '2',
      title: 'Backend Engineer (Python)',
      company: 'Tech Corp',
      location: 'Remoto',
      salary: { min: 45000, max: 65000 },
      description: 'Ingeniero Backend con experiencia en Python y FastAPI...',
      requirements: ['Python', 'FastAPI', 'PostgreSQL'],
      postedDate: new Date('2024-01-10'),
      views: 98,
      applications: 7,
      status: 'active',
    },
  ]);

  const [applications, setApplications] = useState<Application[]>([
    {
      id: 'app1',
      jobId: '1',
      candidateName: 'Carlos López',
      candidateEmail: 'carlos@example.com',
      appliedDate: new Date('2024-01-20'),
      status: 'pending',
      resume: 'CV_Carlos_Lopez.pdf',
    },
    {
      id: 'app2',
      jobId: '1',
      candidateName: 'María García',
      candidateEmail: 'maria@example.com',
      appliedDate: new Date('2024-01-18'),
      status: 'interview',
      resume: 'CV_Maria_Garcia.pdf',
    },
  ]);

  const [newJob, setNewJob] = useState({
    title: '',
    location: '',
    salaryMin: '',
    salaryMax: '',
    description: '',
    requirements: '',
  });

  const handleCreateJob = () => {
    if (!newJob.title || !newJob.location) {
      alert('Completa los campos requeridos');
      return;
    }

    const job: JobPosting = {
      id: Date.now().toString(),
      title: newJob.title,
      company: 'Tech Corp',
      location: newJob.location,
      salary: {
        min: parseInt(newJob.salaryMin) || 0,
        max: parseInt(newJob.salaryMax) || 0,
      },
      description: newJob.description,
      requirements: newJob.requirements
        .split(',')
        .map((r) => r.trim())
        .filter((r) => r),
      postedDate: new Date(),
      views: 0,
      applications: 0,
      status: 'draft',
    };

    setJobs([...jobs, job]);
    setShowNewJobModal(false);
    setNewJob({
      title: '',
      location: '',
      salaryMin: '',
      salaryMax: '',
      description: '',
      requirements: '',
    });
  };

  const handleDeleteJob = (id: string) => {
    setJobs(jobs.filter((j) => j.id !== id));
  };

  const handlePublishJob = (id: string) => {
    setJobs(jobs.map((j) => (j.id === id ? { ...j, status: 'active' as const } : j)));
  };

  const handleUpdateApplicationStatus = (appId: string, status: Application['status']) => {
    setApplications(applications.map((app) => (app.id === appId ? { ...app, status } : app)));
  };

  const activeJobCount = jobs.filter((j) => j.status === 'active').length;
  const totalApplications = applications.length;
  const totalViews = jobs.reduce((sum, j) => sum + j.views, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg p-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold mb-2">👔 Panel de Reclutador</h1>
            <p className="opacity-90">Gestiona tus ofertas de empleo y candidatos</p>
          </div>
          <button
            onClick={() => setShowNewJobModal(true)}
            className="bg-white text-purple-600 px-4 py-2 rounded-lg font-semibold hover:bg-gray-100 transition-colors flex items-center gap-2"
          >
            <Plus size={18} />
            Nueva Oferta
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <KPICard
          label="Ofertas Activas"
          value={activeJobCount.toString()}
          icon={<Briefcase className="text-purple-600" size={24} />}
          color="bg-purple-50 border-purple-200"
        />
        <KPICard
          label="Aplicaciones"
          value={totalApplications.toString()}
          icon={<Users className="text-blue-600" size={24} />}
          color="bg-blue-50 border-blue-200"
        />
        <KPICard
          label="Vistas Totales"
          value={totalViews.toString()}
          icon={<Eye className="text-green-600" size={24} />}
          color="bg-green-50 border-green-200"
        />
        <KPICard
          label="Tasa de Respuesta"
          value={`${
            totalApplications > 0 ? Math.round((totalApplications / (totalViews || 1)) * 100) : 0
          }%`}
          icon={<TrendingUp className="text-orange-600" size={24} />}
          color="bg-orange-50 border-orange-200"
        />
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <div className="flex gap-4">
          {[
            { id: 'overview', label: '📊 Resumen' },
            { id: 'jobs', label: '📋 Mis Ofertas' },
            { id: 'applications', label: '👥 Aplicaciones' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2 font-medium transition-colors ${
                activeTab === tab.id
                  ? 'text-purple-600 border-b-2 border-purple-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Ofertas Recientes */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-bold mb-4">Ofertas Recientes</h3>
            <div className="space-y-3">
              {jobs.slice(0, 3).map((job) => (
                <div
                  key={job.id}
                  className="p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold text-gray-900">{job.title}</p>
                      <p className="text-sm text-gray-600">{job.location}</p>
                    </div>
                    <span
                      className={`px-2 py-1 rounded text-xs font-semibold ${
                        job.status === 'active'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {job.status === 'active' ? '🟢 Activa' : '⚪ Borrador'}
                    </span>
                  </div>
                  <div className="flex gap-4 mt-2 text-xs text-gray-600">
                    <span>👁️ {job.views} vistas</span>
                    <span>📝 {job.applications} aplicaciones</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Aplicaciones Pendientes */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-bold mb-4">Aplicaciones Pendientes</h3>
            <div className="space-y-3">
              {applications
                .filter((app) => app.status === 'pending')
                .slice(0, 3)
                .map((app) => (
                  <div key={app.id} className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                    <p className="font-semibold text-gray-900">{app.candidateName}</p>
                    <p className="text-sm text-gray-600">{app.candidateEmail}</p>
                    <div className="flex gap-2 mt-2">
                      <button className="text-xs bg-blue-600 text-white px-2 py-1 rounded hover:bg-blue-700">
                        Revisar
                      </button>
                      <button className="text-xs bg-gray-300 text-gray-700 px-2 py-1 rounded hover:bg-gray-400">
                        Descartar
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'jobs' && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="text-lg font-bold mb-6">Mis Ofertas de Empleo</h3>
          <div className="space-y-4">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h4 className="text-lg font-bold text-gray-900">{job.title}</h4>
                    <p className="text-sm text-gray-600">
                      {job.location} • ${job.salary.min}-${job.salary.max}
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-sm font-semibold ${
                      job.status === 'active'
                        ? 'bg-green-100 text-green-700'
                        : job.status === 'draft'
                        ? 'bg-yellow-100 text-yellow-700'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {job.status === 'active'
                      ? '🟢 Activa'
                      : job.status === 'draft'
                      ? '📝 Borrador'
                      : '🔴 Cerrada'}
                  </span>
                </div>

                <p className="text-gray-700 mb-3 line-clamp-2">{job.description}</p>

                <div className="flex gap-6 mb-4 text-sm text-gray-600">
                  <span className="flex items-center gap-1">
                    <Eye size={16} />
                    {job.views} vistas
                  </span>
                  <span className="flex items-center gap-1">
                    <Users size={16} />
                    {job.applications} aplicaciones
                  </span>
                  <span className="flex items-center gap-1">
                    <MessageSquare size={16} />
                    {
                      applications.filter((a) => a.jobId === job.id && a.status === 'pending')
                        .length
                    }{' '}
                    pendientes
                  </span>
                </div>

                <div className="flex gap-2">
                  {job.status === 'draft' && (
                    <button
                      onClick={() => handlePublishJob(job.id)}
                      className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center justify-center gap-2"
                    >
                      Publicar Oferta
                    </button>
                  )}
                  <button className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors">
                    <Edit2 size={16} />
                    Editar
                  </button>
                  <button
                    onClick={() => handleDeleteJob(job.id)}
                    className="flex items-center gap-2 px-4 py-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors"
                  >
                    <Trash2 size={16} />
                    Eliminar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'applications' && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="text-lg font-bold mb-6">Aplicaciones de Candidatos</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-gray-200">
                <tr className="text-left text-gray-700 font-semibold">
                  <th className="pb-3">Candidato</th>
                  <th className="pb-3">Oferta</th>
                  <th className="pb-3">Fecha</th>
                  <th className="pb-3">Estado</th>
                  <th className="pb-3">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((app) => (
                  <tr key={app.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3">
                      <div>
                        <p className="font-medium text-gray-900">{app.candidateName}</p>
                        <p className="text-gray-600">{app.candidateEmail}</p>
                      </div>
                    </td>
                    <td className="py-3">{jobs.find((j) => j.id === app.jobId)?.title}</td>
                    <td className="py-3 text-gray-600">
                      {app.appliedDate.toLocaleDateString('es-ES')}
                    </td>
                    <td className="py-3">
                      <select
                        value={app.status}
                        onChange={(e) =>
                          handleUpdateApplicationStatus(app.id, e.target.value as any)
                        }
                        className={`px-3 py-1 rounded text-sm font-semibold border-0 ${
                          app.status === 'pending'
                            ? 'bg-yellow-100 text-yellow-700'
                            : app.status === 'interview'
                            ? 'bg-blue-100 text-blue-700'
                            : app.status === 'hired'
                            ? 'bg-green-100 text-green-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        <option value="pending">⏳ Pendiente</option>
                        <option value="reviewed">👀 Revisada</option>
                        <option value="interview">📞 Entrevista</option>
                        <option value="rejected">❌ Rechazada</option>
                        <option value="hired">✅ Contratada</option>
                      </select>
                    </td>
                    <td className="py-3">
                      <button className="text-blue-600 hover:text-blue-700 font-medium">
                        Ver CV
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Nueva Oferta */}
      {showNewJobModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-screen overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold">Nueva Oferta de Empleo</h2>
              <button
                onClick={() => setShowNewJobModal(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X size={24} />
              </button>
            </div>

            <form className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Título del Puesto *
                </label>
                <input
                  type="text"
                  value={newJob.title}
                  onChange={(e) => setNewJob({ ...newJob, title: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  placeholder="ej: Senior React Developer"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Ubicación *
                  </label>
                  <input
                    type="text"
                    value={newJob.location}
                    onChange={(e) => setNewJob({ ...newJob, location: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder="ej: Madrid, Remoto"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Salario Estimado
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={newJob.salaryMin}
                      onChange={(e) => setNewJob({ ...newJob, salaryMin: e.target.value })}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder="Min"
                    />
                    <span className="text-gray-500 py-2">-</span>
                    <input
                      type="number"
                      value={newJob.salaryMax}
                      onChange={(e) => setNewJob({ ...newJob, salaryMax: e.target.value })}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder="Max"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Descripción del Puesto
                </label>
                <textarea
                  value={newJob.description}
                  onChange={(e) => setNewJob({ ...newJob, description: e.target.value })}
                  rows={4}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  placeholder="Describe el puesto, responsabilidades, etc."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Requisitos (separados por coma)
                </label>
                <input
                  type="text"
                  value={newJob.requirements}
                  onChange={(e) => setNewJob({ ...newJob, requirements: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  placeholder="ej: React, TypeScript, 5+ años experiencia"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={handleCreateJob}
                  className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center justify-center gap-2"
                >
                  <Save size={18} />
                  Guardar como Borrador
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewJobModal(false)}
                  className="flex-1 px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Componente para KPI cards
 */
interface KPICardProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  color: string;
}

const KPICard: React.FC<KPICardProps> = ({ label, value, icon, color }) => (
  <div className={`border rounded-lg p-4 ${color}`}>
    <div className="flex items-start justify-between">
      <div>
        <p className="text-sm text-gray-600 mb-1">{label}</p>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
      </div>
      {icon}
    </div>
  </div>
);

export default RecruiterDashboard;
