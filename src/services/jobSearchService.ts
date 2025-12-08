import { Timestamp } from 'firebase/firestore'; // O el tipo que uses en el frontend

// NOTA: Reemplaza esta URL por la URL real de tu Cloud Function `searchJobs`.
// La puedes encontrar en la consola de Firebase, en la sección de Functions.
const SEARCH_JOBS_URL = 'https://searchjobs-zix257o34q-uc.a.run.app'; // <-- ¡REEMPLAZA ESTO!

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
  postedAt?: Date; // Usamos `postedAt` para consistencia con el backend
  employmentType?: string;
  skills?: string[];
}

/**
 * Busca trabajos llamando a tu propio backend (Cloud Function `searchJobs`).
 * @param query El término de búsqueda del usuario.
 * @param token El token de autenticación de Firebase del usuario (opcional pero recomendado).
 * @returns Una promesa que se resuelve con la lista de trabajos encontrados.
 */
export const searchJobs = async (query: string, token?: string): Promise<JobListing[]> => {
  console.log(`Iniciando búsqueda de trabajos en el backend con la query: "${query}"`);

  if (!query) {
    console.warn('El término de búsqueda está vacío.');
    return [];
  }

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const response = await fetch(SEARCH_JOBS_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify({ query }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('Error del servidor al buscar trabajos:', errorData);
      throw new Error(errorData.error || 'La respuesta del servidor no fue exitosa.');
    }

    const data = await response.json();

    // Mapeamos los resultados para convertir el timestamp a un objeto Date del frontend
    const formattedJobs = (data.jobs || []).map((job: any) => {
      if (job.postedAt && job.postedAt.seconds) {
        return { ...job, postedAt: new Date(job.postedAt.seconds * 1000) };
      }
      return job;
    });

    console.log(`Búsqueda exitosa. Se recibieron ${formattedJobs.length} trabajos.`);
    return formattedJobs;
  } catch (error) {
    console.error('Ocurrió un error al contactar el servicio de búsqueda de trabajos:', error);
    // En caso de un error de red o del servidor, devolvemos un array vacío
    // para que la aplicación no se bloquee.
    return [];
  }
};
