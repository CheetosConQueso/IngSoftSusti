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
import { db, collections, JobListing } from '../firebase/firebase';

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
      const jobsMap = new Map(jobsSnapshot.docs.map((doc) => {
        const data = doc.data();
        const postedAt = data.postedAt instanceof Timestamp ? data.postedAt.toDate() : data.postedAt;
        const jobListing: JobListing = { ...data, id: doc.id, postedAt } as JobListing;
        return [doc.id, jobListing];
      }));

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
      if (jobSnap.exists()) {
        const jobData = jobSnap.data();
        const postedAt = jobData.postedAt instanceof Timestamp ? jobData.postedAt.toDate() : jobData.postedAt;
        const jobDetails: JobListing = { ...jobData, id: jobSnap.id, postedAt } as JobListing;
        return { id: savedJobSnap.id, ...savedJobData, job: jobDetails } as SavedJob;
      }
      return null;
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

      // MEJORA DE BÚSQUEDA: Se utiliza un campo `_searchKeywords` que debe existir en los documentos de Firestore.
      // Este campo debe ser un array de strings con todas las palabras clave relevantes en minúsculas.
      // Esto permite usar queries `array-contains` de Firestore, que son mucho más eficientes que filtrar en el cliente.
      if (filters.keyword) {
        const keyword = filters.keyword.toLowerCase().trim();
        if (keyword) {
          // Esta query busca documentos donde el array `_searchKeywords` contenga la palabra clave.
          // Para que funcione, necesitarás un índice en `_searchKeywords`.
          // NOTA: Esta implementación simple busca una sola palabra clave.
          constraints.push(where('_searchKeywords', 'array-contains', keyword));
        }
      }

      if (filters.location) {
        // Este índice debe ser creado en Firestore
        constraints.push(where('location', '>=', filters.location.toLowerCase()));
        constraints.push(where('location', '<=', filters.location.toLowerCase() + '\uf8ff'));
      }
      if (filters.minSalary) {
        // Este índice compuesto (ej. _searchKeywords + salary.min) puede ser requerido por Firestore.
        constraints.push(where('salary.min', '>=', filters.minSalary));
      }

      constraints.push(orderBy('postedAt', 'desc'), limit(pageLimit));

      const q = query(collection(db, collections.JOBS), ...constraints);
      const snapshot = await getDocs(q);
      const jobs = snapshot.docs.map(doc => {
        const data = doc.data();
        // Convierte el Timestamp de Firestore a un objeto Date de JavaScript
        const postedAt = data.postedAt instanceof Timestamp ? data.postedAt.toDate() : data.postedAt;
        return {
          id: doc.id,
          ...data,
          postedAt,
        } as JobListing;
      });

      return jobs;
    } catch (error) {
      console.error('Error buscando ofertas:', error);
      return [];
    }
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
