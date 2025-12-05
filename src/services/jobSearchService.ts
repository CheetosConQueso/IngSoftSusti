import axios from 'axios';
import { Timestamp } from 'firebase/firestore';

export interface JobListing {
  id: string;
  title: string;
  company: string;
  location: string;
  salary?: {
    min: number;
    max: number;
    currency: string;
  };
  description?: string;
  jobUrl: string;
  source: string;
  postedDate: Date;
  employmentType?: string;
  skills?: string[];
  sourceId?: string; // ID único de la fuente externa
}

/**
 * Servicio para buscar empleos desde APIs reales
 * Soporta múltiples fuentes: JSearch API (RapidAPI), LinkedIn, Indeed, etc.
 */
export class JobSearchService {
  private jsearchApiKey = import.meta.env.VITE_JSEARCH_API_KEY || '';
  private jsearchBaseUrl = 'https://jsearch.p.rapidapi.com/search';

  // Fallback a datos simulados si no hay API key
  private useSimulation = !this.jsearchApiKey;

  /**
   * Busca empleos usando JSearch API
   * Requiere: VITE_JSEARCH_API_KEY en .env.local
   */
  async searchJobs(
    query: string,
    location: string = 'remote',
    limit: number = 20
  ): Promise<JobListing[]> {
    try {
      if (this.useSimulation) {
        console.warn('JSearch API key no configurada, usando datos simulados');
        return this.getSimulatedJobs(query, location);
      }

      const response = await axios.get(this.jsearchBaseUrl, {
        params: {
          query: `${query} in ${location}`,
          num_pages: 1,
          page: 1,
          date_posted: 'week',
        },
        headers: {
          'x-rapidapi-key': this.jsearchApiKey,
          'x-rapidapi-host': 'jsearch.p.rapidapi.com',
        },
      });

      return this.formatJSearchResults(response.data.data || []);
    } catch (error) {
      console.error('Error buscando en JSearch API:', error);
      return this.getSimulatedJobs(query, location);
    }
  }

  /**
   * Formatea resultados de JSearch API
   */
  private formatJSearchResults(results: any[]): JobListing[] {
    return results.map((job) => ({
      id: job.job_id || `jsearch-${Date.now()}-${Math.random()}`,
      title: job.job_title || 'Sin título',
      company: job.employer_name || 'Empresa no especificada',
      location: job.job_country || 'Ubicación no especificada',
      salary: this.parseSalary(
        job.job_salary_currency,
        job.job_salary_period,
        job.job_salary_range
      ),
      description: job.job_description?.substring(0, 500) || '',
      jobUrl: job.job_apply_link || job.job_apply_mobile_link || '#',
      source: job.job_google_link ? 'Google Jobs' : 'JSearch API',
      postedDate: new Date(job.job_posted_at_datetime_utc || Date.now()),
      employmentType: job.job_employment_type || undefined,
      skills: this.extractSkills(job.job_description),
      sourceId: job.job_id,
    }));
  }

  /**
   * Extrae información de salario
   */
  private parseSalary(currency: string, period: string, range?: any) {
    if (!range || typeof range !== 'object') return undefined;

    return {
      min: range.min || 0,
      max: range.max || range.min || 0,
      currency: currency || 'USD',
    };
  }

  /**
   * Extrae habilidades del descripción
   */
  private extractSkills(description?: string): string[] {
    if (!description) return [];

    const skillKeywords = [
      'javascript',
      'typescript',
      'react',
      'node',
      'python',
      'java',
      'c\\+\\+',
      'sql',
      'mongodb',
      'firebase',
      'aws',
      'docker',
      'kubernetes',
      'git',
      'html',
      'css',
      'angular',
      'vue',
      'express',
      'django',
      'flask',
      'rest api',
      'graphql',
      'microservices',
      'agile',
      'scrum',
    ];

    const found = new Set<string>();
    const lowerDesc = description.toLowerCase();

    skillKeywords.forEach((skill) => {
      if (lowerDesc.includes(skill)) found.add(skill);
    });

    return Array.from(found);
  }

  /**
   * Datos simulados para desarrollo sin API
   */
  private getSimulatedJobs(query: string, location: string): JobListing[] {
    const now = new Date();
    const companies = [
      { name: 'Google', logo: '🔍' },
      { name: 'Meta', logo: 'f' },
      { name: 'Amazon', logo: 'A' },
      { name: 'Microsoft', logo: 'M' },
      { name: 'Apple', logo: '🍎' },
      { name: 'Netflix', logo: '▶️' },
    ];

    const positions = ['Senior', 'Junior', 'Mid-level', 'Lead', 'Principal'];

    const roles = [
      'Full Stack Developer',
      'Frontend Engineer',
      'Backend Engineer',
      'DevOps Engineer',
      'Data Scientist',
      'Product Manager',
    ];

    return Array.from({ length: 12 }, (_, i) => {
      const company = companies[i % companies.length];
      const position = positions[i % positions.length];
      const role = roles[i % roles.length];
      const postedDaysAgo = Math.floor(Math.random() * 7) + 1;
      const postedDate = new Date(now);
      postedDate.setDate(postedDate.getDate() - postedDaysAgo);

      return {
        id: `sim-${i}`,
        title: `${position} ${role}`,
        company: company.name,
        location: location === 'remote' ? 'Remote / Hybrid' : location,
        salary: {
          min: 60000 + Math.random() * 40000,
          max: 120000 + Math.random() * 60000,
          currency: 'USD',
        },
        description: `Estamos buscando un ${position.toLowerCase()} ${role.toLowerCase()} para unirse a nuestro equipo en ${
          company.name
        }. Responsabilidades incluyen desarrollo de features, colaboración en equipo y mejora continua.`,
        jobUrl: `https://example.com/jobs/${i}`,
        source: 'Simulado',
        postedDate,
        employmentType: 'Full-time',
        skills: ['javascript', 'react', 'typescript', 'rest api'],
        sourceId: `sim-id-${i}`,
      };
    });
  }

  /**
   * Busca empleos por palabras clave avanzadas
   */
  async advancedSearch(filters: {
    keywords?: string;
    location?: string;
    minSalary?: number;
    maxSalary?: number;
    employmentType?: string;
    datePosted?: 'week' | 'month' | 'anytime';
  }): Promise<JobListing[]> {
    const {
      keywords = 'developer',
      location = 'remote',
      employmentType = 'full_time',
      datePosted = 'week',
    } = filters;

    try {
      if (this.useSimulation) {
        return this.getSimulatedJobs(keywords, location);
      }

      const response = await axios.get(this.jsearchBaseUrl, {
        params: {
          query: `${keywords} in ${location}`,
          employment_type: employmentType,
          date_posted: datePosted,
          num_pages: 1,
          page: 1,
        },
        headers: {
          'x-rapidapi-key': this.jsearchApiKey,
          'x-rapidapi-host': 'jsearch.p.rapidapi.com',
        },
      });

      let jobs = this.formatJSearchResults(response.data.data || []);

      // Aplicar filtros adicionales
      if (filters.minSalary) {
        jobs = jobs.filter((j) => !j.salary || j.salary.max >= filters.minSalary!);
      }
      if (filters.maxSalary) {
        jobs = jobs.filter((j) => !j.salary || j.salary.min <= filters.maxSalary!);
      }

      return jobs;
    } catch (error) {
      console.error('Error en búsqueda avanzada:', error);
      return this.getSimulatedJobs(keywords, location);
    }
  }
}

export default new JobSearchService();
