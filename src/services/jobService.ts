import axios from 'axios';

// URL de tu función de Cloud Functions que hemos creado previamente.
// Asegúrate de que el nombre de la función 'searchJobs' coincida con el que desplegaste.
const API_URL = 'https://us-central1-chapatuchamba-cdd3a.cloudfunctions.net/searchJobs';

// Define the structure of the job object as returned by the CTS API
// This is a simplified version of protos.google.cloud.talent.v4.IJob
export interface CTSJob {
  name?: string | null; // Full resource name, e.g., projects/chapatuchamba-cdd3a/tenants/default/jobs/12345
  requisitionId?: string | null; // The actual job ID
  title?: string | null;
  companyDisplayName?: string | null;
  addresses?: string[] | null;
  description?: string | null;
  applicationInfo?: {
    uris?: string[] | null;
  } | null;
  postingPublishTime?: {
    seconds?: number | null;
    nanos?: number | null;
  } | null;
  customAttributes?: {
    skills?: {
      stringValues?: {
        values?: string[] | null;
      } | null;
    } | null;
    // Add other custom attributes if needed
  } | null;
  compensationInfo?: { // Simplified protos.google.cloud.talent.v4.ICompensationInfo
    entries?: Array<{
      type?: number | null; // protos.google.cloud.talent.v4.CompensationInfo.CompensationType
      unit?: number | null; // protos.google.cloud.talent.v4.CompensationInfo.CompensationUnit
      range?: {
        minCompensation?: {
          units?: number | null;
          nanos?: number | null;
          currencyCode?: string | null;
        } | null;
        maxCompensation?: {
          units?: number | null;
          nanos?: number | null;
          currencyCode?: string | null;
        } | null;
      } | null;
      amount?: {
        units?: number | null;
        nanos?: number | null;
        currencyCode?: string | null;
      } | null;
    } | null> | null;
  } | null;
}

// Define the structure of a single matching job result from the CTS API
// This is a simplified version of protos.google.cloud.talent.v4.ISearchJobsResponse.IMatchingJob
export interface MatchingJobResult {
  job?: CTSJob | null;
  jobSummary?: string | null;
  jobTitleSnippet?: string | null;
  searchTextSnippet?: string | null;
  // Add other properties from protos.google.cloud.talent.v4.ISearchJobsResponse.IMatchingJob if used
}

// Definimos una interfaz para la respuesta de la API para mayor seguridad de tipos.
export interface SearchApiResponse {
  matchingJobs?: MatchingJobResult[] | null; // Now it's specific
  nextPageToken?: string | null;
  estimatedTotalSize?: number | null;
  // ...otras propiedades que devuelve tu API.
}

/**
 * Llama al endpoint searchJobs para buscar trabajos.
 * @param searchTerm El texto a buscar. Si es una cadena vacía, la API devolverá todos los trabajos.
 * @param pageToken Token opcional para paginación (cargar más resultados).
 * @returns La respuesta de la API.
 */
const search = async (searchTerm: string, pageToken?: string): Promise<SearchApiResponse> => {
  const params = new URLSearchParams();

  // Solo añadimos el parámetro 'q' si el término de búsqueda no está vacío.
  if (searchTerm) {
    params.append('q', searchTerm);
  }
  if (pageToken) {
    params.append('pageToken', pageToken);
  }

  const fullUrl = `${API_URL}?${params.toString()}`;

  const response = await axios.get<SearchApiResponse>(fullUrl);
  return response.data;
};

export const jobService = {
  search,
};