import { useState, useEffect } from 'react';
import {
  BarChart3,
  TrendingUp,
  Users,
  Briefcase,
  DollarSign,
  MapPin,
  Award,
  Download,
} from 'lucide-react';
import { JobOffer } from '@/types';
import marketAnalyticsService, { MarketAnalytics } from '@/services/marketAnalyticsService';

interface ReportsScreenProps {
  jobs?: JobOffer[];
  userEmail?: string;
}

/**
 * Pantalla de reportes y análisis de mercado laboral
 */
const ReportsScreen: React.FC<ReportsScreenProps> = ({
  jobs = [],
  userEmail = 'user@example.com',
}) => {
  const [analytics, setAnalytics] = useState<MarketAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTab, setSelectedTab] = useState<'overview' | 'skills' | 'companies' | 'locations'>(
    'overview'
  );

  useEffect(() => {
    // Simula carga de análisis
    setTimeout(() => {
      const analysis = marketAnalyticsService.analyzeMarket(jobs);
      setAnalytics(analysis);
      setLoading(false);
    }, 500);
  }, [jobs]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Analizando datos del mercado...</p>
        </div>
      </div>
    );
  }

  if (!analytics || analytics.totalJobs === 0) {
    return (
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
        <Briefcase className="mx-auto text-yellow-600 mb-3" size={48} />
        <h3 className="font-semibold text-gray-900 mb-2">Sin datos disponibles</h3>
        <p className="text-gray-600">Realiza búsquedas de empleos para generar reportes</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg p-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold mb-2">📊 Reportes de Mercado</h1>
            <p className="opacity-90">Análisis e insights del mercado laboral</p>
          </div>
          <button className="bg-white text-blue-600 px-4 py-2 rounded-lg font-semibold hover:bg-gray-100 transition-colors flex items-center gap-2">
            <Download size={18} />
            Descargar PDF
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          label="Total de Ofertas"
          value={analytics.totalJobs.toString()}
          icon={<Briefcase className="text-blue-600" size={24} />}
          color="bg-blue-50 border-blue-200"
        />
        <KPICard
          label="Salario Promedio"
          value={`$${analytics.averageSalary.toLocaleString()}`}
          icon={<DollarSign className="text-green-600" size={24} />}
          color="bg-green-50 border-green-200"
        />
        <KPICard
          label="Skill Top"
          value={analytics.topSkills[0]?.skill || 'N/A'}
          subtext={`${analytics.topSkills[0]?.count || 0} ofertas`}
          icon={<Award className="text-purple-600" size={24} />}
          color="bg-purple-50 border-purple-200"
        />
        <KPICard
          label="Antigüedad Promedio"
          value={`${analytics.averagePostingAgeInDays} días`}
          icon={<TrendingUp className="text-orange-600" size={24} />}
          color="bg-orange-50 border-orange-200"
        />
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <div className="flex gap-4">
          {[
            { id: 'overview', label: '📈 Resumen General' },
            { id: 'skills', label: '💡 Top Skills' },
            { id: 'companies', label: '🏢 Empresas' },
            { id: 'locations', label: '📍 Ubicaciones' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSelectedTab(tab.id as any)}
              className={`px-4 py-2 font-medium transition-colors ${
                selectedTab === tab.id
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div>
        {selectedTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Salary Range */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <DollarSign size={20} />
                Rango de Salarios
              </h3>
              <div className="space-y-3">
                <div>
                  <p className="text-sm text-gray-600">Salario Mínimo</p>
                  <p className="text-2xl font-bold text-green-600">
                    ${analytics.salaryRange.min.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Salario Máximo</p>
                  <p className="text-2xl font-bold text-green-600">
                    ${analytics.salaryRange.max.toLocaleString()}
                  </p>
                </div>
                <div className="mt-4 p-3 bg-blue-50 rounded">
                  <p className="text-sm text-gray-700">
                    <strong>Promedio:</strong> ${analytics.averageSalary.toLocaleString()}
                  </p>
                </div>
              </div>
            </div>

            {/* Employment Types */}
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <Briefcase size={20} />
                Tipos de Contrato
              </h3>
              <div className="space-y-3">
                {Object.entries(analytics.employmentTypeDistribution)
                  .sort((a, b) => b[1] - a[1])
                  .map(([type, count]) => (
                    <div key={type}>
                      <div className="flex justify-between mb-1">
                        <span className="text-sm font-medium text-gray-700">{type}</span>
                        <span className="text-sm text-gray-600">
                          {count} ({Math.round((count / analytics.totalJobs) * 100)}%)
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full transition-all"
                          style={{ width: `${(count / analytics.totalJobs) * 100}%` }}
                        ></div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {selectedTab === 'skills' && (
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-bold mb-6">Top 10 Skills Más Demandados</h3>
            <div className="space-y-4">
              {analytics.topSkills.map((skill, index) => (
                <div key={skill.skill}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center justify-center w-8 h-8 bg-blue-100 text-blue-600 rounded-full font-bold text-sm">
                        {index + 1}
                      </span>
                      <span className="font-medium text-gray-900 capitalize">{skill.skill}</span>
                    </div>
                    <span className="text-sm font-semibold text-blue-600">
                      {skill.count} ofertas
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-3">
                    <div
                      className="bg-gradient-to-r from-blue-500 to-indigo-500 h-3 rounded-full transition-all"
                      style={{
                        width: `${
                          (skill.count / Math.max(...analytics.topSkills.map((s) => s.count))) * 100
                        }%`,
                      }}
                    ></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {selectedTab === 'companies' && (
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-bold mb-6">Top 10 Empresas</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {analytics.topCompanies.map((company, index) => (
                <div
                  key={company.company}
                  className="p-4 bg-gradient-to-br from-gray-50 to-gray-100 rounded-lg border border-gray-200 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-10 h-10 bg-blue-600 text-white rounded-lg flex items-center justify-center font-bold">
                      {index + 1}
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-gray-900">{company.company}</h4>
                      <p className="text-sm text-gray-600 mt-1">
                        {company.count} {company.count === 1 ? 'oferta' : 'ofertas'}
                      </p>
                      <div className="mt-2 w-full bg-gray-300 rounded-full h-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full"
                          style={{
                            width: `${
                              (company.count /
                                Math.max(...analytics.topCompanies.map((c) => c.count))) *
                              100
                            }%`,
                          }}
                        ></div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {selectedTab === 'locations' && (
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-bold mb-6 flex items-center gap-2">
              <MapPin size={20} />
              Ubicaciones Más Activas
            </h3>
            <div className="space-y-4">
              {analytics.jobsByLocation.map((location, index) => (
                <div key={location.location}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">📍</span>
                      <span className="font-medium text-gray-900">{location.location}</span>
                    </div>
                    <span className="text-sm font-semibold text-blue-600">
                      {location.count} ofertas
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-green-500 h-2 rounded-full transition-all"
                      style={{
                        width: `${
                          (location.count /
                            Math.max(...analytics.jobsByLocation.map((l) => l.count))) *
                          100
                        }%`,
                      }}
                    ></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer Info */}
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-sm text-gray-600">
        <p>
          📅 Análisis generado en tiempo real basado en {analytics.totalJobs} ofertas de empleo.
          Última actualización: {new Date().toLocaleDateString('es-ES')}
        </p>
      </div>
    </div>
  );
};

/**
 * Componente reutilizable para KPI cards
 */
interface KPICardProps {
  label: string;
  value: string;
  subtext?: string;
  icon: React.ReactNode;
  color: string;
}

const KPICard: React.FC<KPICardProps> = ({ label, value, subtext, icon, color }) => (
  <div className={`border rounded-lg p-4 ${color}`}>
    <div className="flex items-start justify-between">
      <div>
        <p className="text-sm text-gray-600 mb-1">{label}</p>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        {subtext && <p className="text-xs text-gray-500 mt-1">{subtext}</p>}
      </div>
      {icon}
    </div>
  </div>
);

export default ReportsScreen;
