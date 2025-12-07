import { onSchedule } from "firebase-functions/v2/scheduler";
import * as admin from "firebase-admin";
import * as logger from "firebase-functions/logger";
import { JobServiceClient, protos } from "@google-cloud/talent";

const db = admin.firestore();
const talentClient = new JobServiceClient();
// --- Interfaces (deberían estar en un archivo compartido, ej: /common/types.ts) ---

interface JobListing {
  id: string;
  title: string;
  company: string;
  location: string;
  salary?: { min: number; max: number; currency: string };
  description?: string;
  jobUrl: string;
  source: string;
  postedAt: admin.firestore.Timestamp;
  lastValidatedAt?: admin.firestore.Timestamp;
  employmentType?: string;
  skills?: string[];
  sourceId?: string;
}

interface UserPreferences {
  keywords: string[];
  minSalary: number;
  locations: string[];
  jobTypes: string[];
}

// --- 1. Agregador de Empleos (Job Aggregator) ---
/**
 * Se ejecuta cada hora para buscar nuevas ofertas de trabajo usando la API
 * de Google Cloud Talent Solution y las guarda en la colección `jobs`.
 */
export const jobAggregator = onSchedule("every 60 minutes", async (event) => {
    logger.info("Iniciando jobAggregator...");
    const projectId = process.env.GCLOUD_PROJECT;
    if (!projectId) {
      logger.error("GCLOUD_PROJECT no está definido. Saliendo.");
      return;
    }
    const parent = `projects/${projectId}`;

    try {
      // Construir la solicitud para la API de Talent Solution
      const request = {
        parent: parent,
        requestMetadata: {
          userId: "job-aggregator-function",
          sessionId: `session-${Date.now()}`,
          domain: "careers.chapatuchamba.com", // Dominio de tu app
        },
        jobQuery: {
          query: '("software developer" OR "ingeniero de software")',
          // Puedes agregar más filtros como locationFilters, companyDisplayNames, etc.
        },
        jobView: protos.google.cloud.talent.v4.JobView.JOB_VIEW_FULL,
        pageSize: 50, // Traer hasta 50 trabajos por ejecución
      };

      const [response] = await talentClient.searchJobs(request);
      const matchingJobs = response.matchingJobs || [];

      if (matchingJobs.length === 0) {
        logger.info("No se encontraron nuevos trabajos en esta ejecución.");
        return;
      }

      const batch = db.batch();
      let newJobsCount = 0;

      for (const matchingJob of matchingJobs) {
        const job = matchingJob.job;
        if (!job || !job.requisitionId || !job.applicationInfo?.uris?.[0]) {
          continue;
        }

        const jobId = job.requisitionId;
        if (!jobId) continue;

        const jobRef = db.collection("jobs").doc(jobId);
        const doc = await jobRef.get();

        // Solo agregar si el trabajo no existe en nuestra DB
        if (!doc.exists) {
          const newJob: JobListing = {
            id: jobId,
            sourceId: jobId,
            title: job.title || "Sin Título",
            company: job.companyDisplayName || "Empresa Desconocida",
            location: job.addresses?.[0] || "Ubicación no especificada",
            description: job.description || "",
            jobUrl: job.applicationInfo.uris[0],
            source: "Cloud Talent Solution",
            postedAt: (job.postingPublishTime && job.postingPublishTime.seconds)
              ? new admin.firestore.Timestamp(
                  Number(job.postingPublishTime.seconds),
                  job.postingPublishTime.nanos || 0
                )
              : admin.firestore.Timestamp.now(),
            lastValidatedAt: admin.firestore.Timestamp.now(),
            // Los skills pueden venir en atributos custom o deben ser extraídos
            skills: [],
            employmentType: job.employmentTypes?.[0]
              ? protos.google.cloud.talent.v4.EmploymentType[job.employmentTypes[0]]
              : "NO_SPECIFIED",
          };
          batch.set(jobRef, newJob);
          newJobsCount++;
        }
      }

      await batch.commit();
      logger.info(`Agregador completado. Se agregaron ${newJobsCount} nuevos trabajos.`);
      return;
    } catch (error: any) {
      if (error.code === 7) {
        logger.error("Error de Permiso: Asegúrate de que la API Cloud Talent Solution esté habilitada en tu proyecto de Google Cloud.");
      }
      logger.error("Error en jobAggregator:", error);
      return;
    }
  });

// --- 2. Validador de Empleos (Job Validator) ---

/**
 * Se ejecuta cada 30 minutos para verificar la validez de las URLs de las ofertas.
 * Si una URL no es válida (ej. devuelve 404), la oferta se elimina.
 */
export const jobValidator = onSchedule("every 30 minutes", async (event) => {
    logger.info("Iniciando jobValidator...");
    const jobsRef = db.collection("jobs");
    // Valida los 25 trabajos más antiguos que no han sido validados
    const snapshot = await jobsRef.orderBy("lastValidatedAt", "asc").limit(25).get();

    if (snapshot.empty) {
      logger.info("No hay trabajos para validar.");
      return;
    }

    const batch = db.batch();
    let invalidJobsCount = 0;

    for (const doc of snapshot.docs) {
      const job = doc.data() as JobListing;
      if (!job.jobUrl) continue;
      try {
        // Usamos fetch, que está disponible globalmente en el entorno de Node.js de Cloud Functions
        const res = await fetch(job.jobUrl, { method: "HEAD", signal: AbortSignal.timeout(5000) });
        // Si la URL es válida, actualiza la fecha de validación
        if (res.ok) {
          batch.update(doc.ref, { lastValidatedAt: admin.firestore.Timestamp.now() });
        } else {
          // Si la URL devuelve un error (404, 503, etc.), se considera inválida
          logger.warn(`Trabajo inválido (status ${res.status}): ${job.id}. Eliminando.`);
          batch.delete(doc.ref);
          invalidJobsCount++;
        }
      } catch (error) {
        // Si la URL no es alcanzable (timeout, DNS error, etc.), elimina la oferta
        logger.warn(`Trabajo inalcanzable (error de red): ${job.id}. Eliminando.`, error);
        batch.delete(doc.ref);
        invalidJobsCount++;
        // NOTA: Aquí iría la lógica para eliminar las referencias en las subcolecciones de usuarios (fan-out delete).
      }
    }

    await batch.commit();
    if (invalidJobsCount > 0) {
      logger.info(`Validador completado. Se eliminaron ${invalidJobsCount} trabajos inválidos.`);
    } else {
      logger.info("Validador completado. Todos los trabajos verificados son válidos.");
    }
    return;
  });

// --- 3. Motor de Recomendaciones (Recommendation Engine) ---

/**
 * Se ejecuta una vez al día para generar recomendaciones personalizadas
 * para cada usuario y las guarda en `users/{userId}/recommendations`.
 */
export const recommendationEngine = onSchedule("every 24 hours", async (event) => {
    logger.info("Iniciando recommendationEngine...");
    const usersSnapshot = await db.collection("users").get();
    const jobsSnapshot = await db.collection("jobs").orderBy("postedAt", "desc").limit(500).get();
    const allJobs = jobsSnapshot.docs.map(doc => doc.data() as JobListing);

    for (const userDoc of usersSnapshot.docs) {
      const userId = userDoc.id;
      const prefs = userDoc.data()?.preferences as UserPreferences | undefined;

      if (!prefs) {
        logger.info(`Usuario ${userId} no tiene preferencias, saltando.`);
        continue;
      }

      const scoredJobs = allJobs
        .map((job) => ({
          job,
          score: calculateJobMatchScore(job, prefs),
        }))
        .filter(({ score }) => score >= 0.4) // Umbral de 40%
        .sort(({ score: a }, { score: b }) => b - a)
        .slice(0, 20); // Top 20

      if (scoredJobs.length > 0) {
        const recommendation = {
          generatedAt: admin.firestore.Timestamp.now(),
          jobs: scoredJobs.map((j) => ({ jobId: j.job.id, score: j.score })),
        };
        const today = new Date().toISOString().split("T")[0];
        await db.collection(`users/${userId}/recommendations`).doc(today).set(recommendation);
        logger.info(`Recomendaciones generadas para el usuario ${userId}.`);
      }
    }
    logger.info("Motor de recomendaciones completado.");
    return;
  });


/**
 * Calcula un score de coincidencia (0-1) entre una oferta y las preferencias del usuario.
 * Esta es la lógica de backend que alimenta el motor de recomendaciones.
 */
function calculateJobMatchScore(job: JobListing, prefs: UserPreferences): number {
  let score = 0;
  const weights = {
    keywords: 0.5,
    location: 0.3,
    salary: 0.2,
  };

  // 1. Coincidencia por palabras clave (50%)
  const jobText = `${job.title} ${job.description} ${(job.skills || []).join(" ")}`.toLowerCase();
  const userKeywords = (prefs.keywords || []).map(k => k.toLowerCase()).filter(k => k.length > 1);

  if (userKeywords.length > 0) {
    const matchedKeywords = userKeywords.filter(keyword => jobText.includes(keyword));
    score += (matchedKeywords.length / userKeywords.length) * weights.keywords;
  }

  // 2. Coincidencia por ubicación (30%)
  const jobLocation = job.location?.toLowerCase() || "";
  const userLocations = (prefs.locations || []).map(l => l.toLowerCase()).filter(l => l.length > 0);

  if (userLocations.length > 0) {
    const locationMatch = userLocations.some(
      (loc) => jobLocation.includes(loc) || loc.includes("remote")
    );
    if (locationMatch) {
      score += weights.location;
    }
  } else {
    // Si el usuario no especifica ubicación, se le da un pequeño bonus
    score += weights.location * 0.5;
  }

  // 3. Coincidencia por salario (20%)
  if (prefs.minSalary > 0) {
    const jobMinSalary = job.salary?.min || 0;
    if (jobMinSalary >= prefs.minSalary) {
      score += weights.salary;
    } else if (jobMinSalary > 0) {
      // Penalización parcial si el salario es menor pero existe
      const ratio = jobMinSalary / prefs.minSalary;
      score += weights.salary * ratio * 0.5;
    }
  } else {
    // Si el usuario no especifica salario, se le da un pequeño bonus
    score += weights.salary * 0.5;
  }

  return Math.min(score, 1); // Normalizar a un máximo de 1
}