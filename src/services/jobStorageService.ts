import {
  collection,
  addDoc,
  setDoc,
  query,
  where,
  getDocs,
  doc,
  getDoc,
  updateDoc,
  deleteDoc,
  orderBy,
  limit,
  Timestamp,
  documentId,
  QueryConstraint,
} from 'firebase/firestore';
import { db, collections } from '../firebase/firebase';
import { JobListing } from './jobSearchService';

export interface SavedJob {
  id: string;
  jobId: string;
  userId: string;
  job: JobListing;
  savedAt: Timestamp;
  notes?: string;
  applied: boolean;
  appliedAt?: Timestamp;
}

export interface UserPreferences {
  userId: string;
  keywords: string[];
  locations: string[];
  jobTypes: string[];
  minSalary: number;
  maxSalary?: number;
  emailFrequency: 'daily' | 'weekly' | 'monthly' | 'never';
  enableNotifications: boolean;
  updatedAt: Timestamp;
}

export interface EmailHistoryLog {
  id: string;
  userId: string;
  jobIds: string[];
  status: 'sent' | 'failed';
  messageId?: string;
  sentAt: Timestamp;
}

/**
 * Servicio para interactuar con las colecciones de trabajos en Firestore.
 */
export class JobStorageService {
  /**
   * Guarda una referencia a una oferta de trabajo para un usuario.
   */
  async saveJob(job: JobListing, userId: string, notes?: string): Promise<string> {
    try {
      if (!db) throw new Error('[FIREBASE] DB not initialized');
      const savedJobRef = doc(collection(db, `users/${userId}/saved_jobs`));
      await setDoc(savedJobRef, {
        jobId: job.id, // Referencia al ID del documento en la colección 'jobs'
        userId,
        savedAt: Timestamp.now(),
        notes: notes || '',
        applied: false,
      });
      return savedJobRef.id;
    } catch (error) {
      console.error('Error guardando oferta:', error);
      throw error;
    }
  }

  /**
   * Obtiene todas las ofertas guardadas de un usuario, realizando un "join"
   * con la colección principal de trabajos.
   */
  async getSavedJobs(userId: string): Promise<SavedJob[]> {
    try {
      if (!db) {
        console.warn('[FIREBASE] DB not initialized - getSavedJobs');
        return [];
      }
      // 1. Obtener las referencias de los trabajos guardados por el usuario
      const q = query(
        collection(db, `users/${userId}/saved_jobs`),
        orderBy('savedAt', 'desc')
      );
      const savedJobsSnapshot = await getDocs(q);
      const savedJobsRefs = savedJobsSnapshot.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<SavedJob, 'id' | 'job'>),
      }));

      if (savedJobsRefs.length === 0) return [];

      // 2. Obtener los detalles completos de los trabajos desde la colección 'jobs'
      const jobIds = savedJobsRefs.map((ref) => ref.jobId);
      const jobsQuery = query(collection(db, collections.JOBS), where(documentId(), 'in', jobIds));
      const jobsSnapshot = await getDocs(jobsQuery);
      const jobsMap = new Map(jobsSnapshot.docs.map((doc) => [doc.id, doc.data() as JobListing]));

      // 3. Combinar los datos
      const savedJobs: SavedJob[] = savedJobsRefs
        .map((savedRef) => {
          const jobDetails = jobsMap.get(savedRef.jobId);
          return jobDetails ? { ...savedRef, job: jobDetails } : null;
        })
        .filter((job): job is SavedJob => job !== null);

      return savedJobs;
    } catch (error) {
      console.error('Error obteniendo ofertas guardadas:', error);
      return [];
    }
  }

  /**
   * Obtiene una oferta guardada específica.
   */
  async getSavedJob(savedJobId: string, userId: string): Promise<SavedJob | null> {
    try {
      if (!db) {
        console.warn('[FIREBASE] DB not initialized - getSavedJob');
        return null;
      }
      const savedJobRef = doc(db, `users/${userId}/saved_jobs`, savedJobId);
      const savedJobSnap = await getDoc(savedJobRef);

      if (!savedJobSnap.exists()) return null;
      const savedJobData = savedJobSnap.data();

      const jobRef = doc(db, collections.JOBS, savedJobData.jobId);
      const jobSnap = await getDoc(jobRef);
      return jobSnap.exists() ? ({ id: savedJobSnap.id, ...savedJobData, job: jobSnap.data() } as SavedJob) : null;
    } catch (error) {
      console.error('Error obteniendo oferta:', error);
      return null;
    }
  }

  /**
   * Elimina una oferta guardada
   */
  async removeSavedJob(savedJobId: string, userId: string): Promise<void> {
    try {
      if (!db) throw new Error('[FIREBASE] DB not initialized');
      await deleteDoc(doc(db, `users/${userId}/saved_jobs`, savedJobId));
    } catch (error) {
      console.error('Error eliminando oferta guardada:', error);
      throw error;
    }
  }

  /**
   * Marca una oferta como aplicada
   */
  async markAsApplied(savedJobId: string, userId: string): Promise<void> {
    try {
      if (!db) throw new Error('[FIREBASE] DB not initialized');
      const docRef = doc(db, `users/${userId}/saved_jobs`, savedJobId);
      await updateDoc(docRef, {
        applied: true,
        appliedAt: Timestamp.now(),
      });
    } catch (error) {
      console.error('Error marcando como aplicada:', error);
      throw error;
    }
  }

  /**
   * Actualiza notas de una oferta
   */
  async updateJobNotes(savedJobId: string, userId: string, notes: string): Promise<void> {
    try {
      if (!db) throw new Error('[FIREBASE] DB not initialized');
      const docRef = doc(db, `users/${userId}/saved_jobs`, savedJobId);
      await updateDoc(docRef, { notes });
    } catch (error) {
      console.error('Error actualizando notas:', error);
      throw error;
    }
  }

  /**
   * Guarda preferencias de búsqueda del usuario
   */
  async saveUserPreferences(
    userId: string,
    preferences: Omit<UserPreferences, 'userId' | 'updatedAt'>
  ): Promise<void> {
    try {
      if (!db) throw new Error('[FIREBASE] DB not initialized');
      // Usamos setDoc con merge:true para crear o actualizar el documento.
      const userDocRef = doc(db, collections.USERS, userId);
      await setDoc(userDocRef, {
        preferences: {
          ...preferences,
          updatedAt: Timestamp.now(),
        },
      }, { merge: true });
    } catch (error) {
      console.error('Error guardando preferencias:', error);
      throw error;
    }
  }

  /**
   * Obtiene preferencias del usuario
   */
  async getUserPreferences(userId: string): Promise<UserPreferences | null> {
    try {
      if (!db) {
        console.warn('[FIREBASE] DB not initialized - getUserPreferences');
        return null;
      }
      const docRef = doc(db, collections.USERS, userId);
      const snapshot = await getDoc(docRef);

      if (!snapshot.exists()) return null;

      const data = snapshot.data();
      return {
        userId,
        ...data.preferences,
      } as UserPreferences;
    } catch (error) {
      console.error('Error obteniendo preferencias:', error);
      return null;
    }
  }

  /**
   * Busca ofertas en la colección central 'jobs' de Firestore.
   * Esta función reemplaza la búsqueda en APIs externas.
   */
  async searchJobs(
    filters: {
      keyword?: string;
      location?: string;
      minSalary?: number;
    } = {},
    pageLimit: number = 20
  ): Promise<JobListing[]> {
    try {
      if (!db) return [];

      const constraints: QueryConstraint[] = [];

      // NOTA: Firestore no soporta búsquedas de texto completo (like '%keyword%') de forma nativa.
      // Para una búsqueda por keyword real, se necesita un servicio como Algolia o Typesense.
      // Aquí simulamos una búsqueda simple por tags o campos específicos si es posible.
      // Por ahora, el filtrado por keyword se hará en el cliente o se omitirá en la query inicial.

      if (filters.location) {
        // Este índice debe ser creado en Firestore
        constraints.push(where('location', '>=', filters.location.toLowerCase()));
        constraints.push(where('location', '<=', filters.location.toLowerCase() + '\uf8ff'));
      }
      if (filters.minSalary) {
        // Este índice debe ser creado en Firestore
        constraints.push(where('salary.min', '>=', filters.minSalary));
      }

      constraints.push(orderBy('postedAt', 'desc'), limit(pageLimit));

      const q = query(collection(db, collections.JOBS), ...constraints);
      const snapshot = await getDocs(q);
      let jobs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as JobListing));

      // Filtrado por keyword en el cliente como solución temporal
      if (filters.keyword) {
        const kw = filters.keyword.toLowerCase();
        jobs = jobs.filter(
          (j) =>
            j.title.toLowerCase().includes(kw) ||
            j.company.toLowerCase().includes(kw) ||
            j.description?.toLowerCase().includes(kw)
        );
      }

      return jobs;
    } catch (error) {
      console.error('Error buscando ofertas:', error);
      return [];
    }
  }

  /**
   * Obtiene ofertas recientes para notificar
   */
  /**
   * Obtiene ofertas de empleo recientes que coinciden con preferencias del usuario
   * Implementa algoritmo de scoring para matching personalizado
   */
  async getRecentJobsForNotification(
    userId: string,
    allJobs: JobListing[],
    matchThreshold: number = 0.5 // 50% de match mínimo
  ): Promise<{ jobs: JobListing[]; scores: Record<string, number> }> {
    try {
      const prefs = await this.getUserPreferences(userId);
      if (!prefs) return { jobs: [], scores: {} };

      // Calcula score de matching para cada oferta
      const scoredJobs = allJobs
        .map((job) => ({
          job,
          score: this.calculateJobMatchScore(job, prefs),
        }))
        .filter(({ score }) => score >= matchThreshold)
        .sort(({ score: a }, { score: b }) => b - a)
        .slice(0, 10); // Top 10 matches

      const scores: Record<string, number> = {};
      const jobs = scoredJobs.map(({ job, score }) => {
        scores[job.id] = score;
        return job;
      });

      return { jobs, scores };
    } catch (error) {
      console.error('Error calculando ofertas recomendadas:', error);
      return { jobs: [], scores: {} };
    }
  }

  /**
   * Calcula score de matching (0-1) entre una oferta y preferencias del usuario
   * Considera: keywords, ubicación, rango salarial, tipo de contrato
   */
  private calculateJobMatchScore(job: JobListing, prefs: UserPreferences): number {
    let score = 0;
    const weights = {
      keywords: 0.4,
      location: 0.2,
      salary: 0.25,
      jobType: 0.15,
    };

    // 1. Matching por keywords/skills (40%)
    const jobKeywords = [
      job.title.toLowerCase(),
      job.description?.toLowerCase() || '',
      (job.skills || []).join(' ').toLowerCase(),
    ].join(' ');

    const userKeywords = (prefs.keywords || [])
      .map((k) => k.toLowerCase())
      .filter((k) => k.length > 0);

    if (userKeywords.length > 0) {
      const matchedKeywords = userKeywords.filter((keyword) => jobKeywords.includes(keyword));
      score += (matchedKeywords.length / userKeywords.length) * weights.keywords;
    } else {
      score += weights.keywords; // Sin preferencias = match automático
    }

    // 2. Matching por ubicación (20%)
    const jobLocation = job.location?.toLowerCase() || '';
    const userLocations = (prefs.locations || [])
      .map((l) => l.toLowerCase())
      .filter((l) => l.length > 0);

    if (userLocations.length > 0) {
      const locationMatch = userLocations.some(
        (loc) => jobLocation.includes(loc) || loc.includes('remoto') || loc.includes('remote')
      );
      score += (locationMatch ? 1 : 0.3) * weights.location;
    } else {
      score += weights.location;
    }

    // 3. Matching por rango salarial (25%)
    if (prefs.minSalary || prefs.maxSalary) {
      const jobSalary =
        typeof job.salary === 'string' ? this.parseSalaryString(job.salary) : job.salary?.min || 0;

      const minOk = !prefs.minSalary || jobSalary >= prefs.minSalary;
      const maxOk = !prefs.maxSalary || jobSalary <= prefs.maxSalary;
      score += (minOk && maxOk ? 1 : 0.4) * weights.salary;
    } else {
      score += weights.salary;
    }

    // 4. Matching por tipo de contrato/empleo (15%)
    const userJobTypes = (prefs.jobTypes || [])
      .map((t) => t.toLowerCase())
      .filter((t) => t.length > 0);

    if (userJobTypes.length > 0) {
      const jobType = job.employmentType?.toLowerCase() || '';
      const typeMatch = userJobTypes.some(
        (type) => jobType.includes(type) || type.includes(jobType)
      );
      score += (typeMatch ? 1 : 0.3) * weights.jobType;
    } else {
      score += weights.jobType;
    }

    return Math.min(score, 1); // Normaliza a máximo 1
  }

  /**
   * Extrae salario numérico de strings como "$5000 - $8000"
   */
  private parseSalaryString(salaryStr: string): number {
    const match = salaryStr.match(/\d+(?:,\d+)?(?:\.\d+)?/);
    return match ? parseInt(match[0].replace(/,/g, '')) : 0;
  }

  /**
   * Registra log de email enviado
   */
  async logEmailNotification(
    userId: string,
    jobIds: string[],
    status: 'sent' | 'failed',
    messageId?: string
  ): Promise<void> {
    try {
      if (!db) {
        console.warn('[FIREBASE] DB not initialized - logEmailNotification');
        return;
      }
      await addDoc(collection(db, collections.EMAIL_LOGS), {
        userId,
        jobIds,
        status,
        messageId,
        sentAt: Timestamp.now(),
      });
    } catch (error) {
      console.error('Error registrando envío de email:', error);
    }
  }

  /**
   * Obtiene historial de emails enviados
   */
  async getEmailHistory(userId: string, limit_count: number = 10): Promise<EmailHistoryLog[]> {
    try {
      if (!db) {
        console.warn('[FIREBASE] DB not initialized - getEmailHistory');
        return [];
      }
      const q = query(
        collection(db, collections.EMAIL_LOGS),
        where('userId', '==', userId),
        orderBy('sentAt', 'desc'),
        limit(limit_count)
      );

      const snapshot = await getDocs(q);
      return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as EmailHistoryLog));
    } catch (error) {
      console.error('Error obteniendo historial de emails:', error);
      return [];
    }
  }
}

export default new JobStorageService();
