// La URL base de la API se obtiene de las variables de entorno de Vite.
// Debes crear un archivo .env.local en la raíz de tu proyecto frontend con:
// VITE_API_BASE_URL="https://api-zix257o34q-uc.a.run.app" (reemplaza con la URL de tu función 'api')
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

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
    const response = await fetch(`${API_BASE_URL}/searchJobs`, {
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

    // Tipo para el objeto de trabajo que viene de la API, donde `postedAt` es un objeto de timestamp.
    type ApiJob = Omit<JobListing, 'postedAt'> & {
      postedAt?: { seconds: number; nanoseconds: number };
    };

    // Mapeamos los resultados para convertir el timestamp a un objeto Date del frontend
    const formattedJobs: JobListing[] = (data.jobs || []).map((job: ApiJob) => {
      const { postedAt, ...rest } = job;
      if (postedAt && typeof postedAt.seconds === 'number') {
        return { ...rest, postedAt: new Date(postedAt.seconds * 1000) };
      }
      return rest;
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
