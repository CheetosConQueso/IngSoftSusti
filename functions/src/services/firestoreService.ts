/**
 * Servicio para almacenar y recuperar datos de Firestore
 */

import * as admin from 'firebase-admin';
import {
  RawJob,
  CleanJob,
  MatchedJob,
  UserPreferencesDoc,
  SyncStatus,
} from '../types';
import * as functions from 'firebase-functions';
import { db } from '../core/firebase';

/**
 * Guarda empleos crudos en Firestore
 */
export async function saveRawJobs(jobs: RawJob[]): Promise<string[]> {
  try {
    const ids: string[] = [];

    for (const job of jobs) {
      const docRef = await db.collection('jobs_raw').add({
        ...job,
        fetchedAt: job.fetchedAt instanceof Date ? admin.firestore.Timestamp.fromDate(job.fetchedAt) : job.fetchedAt,
        createdAt: job.createdAt ? (job.createdAt instanceof Date ? admin.firestore.Timestamp.fromDate(job.createdAt) : job.createdAt) : null,
        postedDate: job.postedDate ? (job.postedDate instanceof Date ? admin.firestore.Timestamp.fromDate(job.postedDate) : job.postedDate) : null,
        expiryDate: job.expiryDate ? (job.expiryDate instanceof Date ? admin.firestore.Timestamp.fromDate(job.expiryDate) : job.expiryDate) : null,
      });
      ids.push(docRef.id);
    }

    functions.logger.info(`[FIRESTORE] Saved ${ids.length} raw jobs`);
    return ids;
  } catch (error) {
    functions.logger.error('[FIRESTORE] Error saving raw jobs:', error);
    throw error;
  }
}

/**
 * Guarda empleos limpios en Firestore
 */
export async function saveCleanJobs(jobs: CleanJob[]): Promise<string[]> {
  try {
    const ids: string[] = [];

    for (const job of jobs) {
      const docRef = await db.collection('jobs_clean').add({
        ...job,
        fetchedAt: job.fetchedAt
          ? job.fetchedAt instanceof Date
            ? admin.firestore.Timestamp.fromDate(job.fetchedAt)
            : job.fetchedAt
          : null,
        createdAt: job.createdAt
          ? job.createdAt instanceof Date
            ? admin.firestore.Timestamp.fromDate(job.createdAt)
            : job.createdAt
          : null,
        validatedAt:
          job.validatedAt instanceof Date ? admin.firestore.Timestamp.fromDate(job.validatedAt) : job.validatedAt,
        postedDate: job.postedDate ? (job.postedDate instanceof Date ? admin.firestore.Timestamp.fromDate(job.postedDate) : job.postedDate) : null,
        expiryDate: job.expiryDate ? (job.expiryDate instanceof Date ? admin.firestore.Timestamp.fromDate(job.expiryDate) : job.expiryDate) : null,
        websiteCheckDate: job.websiteCheckDate ? (job.websiteCheckDate instanceof Date ? admin.firestore.Timestamp.fromDate(job.websiteCheckDate) : job.websiteCheckDate)
          : null,
      });
      ids.push(docRef.id);
    }

    functions.logger.info(`[FIRESTORE] Saved ${ids.length} clean jobs`);
    return ids;
  } catch (error) {
    functions.logger.error('[FIRESTORE] Error saving clean jobs:', error);
    throw error;
  }
}

/**
 * Guarda empleos personalizados para un usuario
 */
export async function saveMatchedJobs(userId: string, jobs: MatchedJob[]): Promise<string[]> {
  try {
    const ids: string[] = [];

    for (const job of jobs) {
      const docRef = await db.collection('jobs_matched').add({
        ...job,
        userId,
        fetchedAt: job.fetchedAt
          ? job.fetchedAt instanceof Date
            ? admin.firestore.Timestamp.fromDate(job.fetchedAt)
            : job.fetchedAt
          : null,
        createdAt: job.createdAt
          ? job.createdAt instanceof Date
            ? admin.firestore.Timestamp.fromDate(job.createdAt)
            : job.createdAt
          : null,
        validatedAt:
          job.validatedAt instanceof Date ? admin.firestore.Timestamp.fromDate(job.validatedAt) : job.validatedAt,
        postedDate: job.postedDate ? (job.postedDate instanceof Date ? admin.firestore.Timestamp.fromDate(job.postedDate) : job.postedDate) : null,
        expiryDate: job.expiryDate ? (job.expiryDate instanceof Date ? admin.firestore.Timestamp.fromDate(job.expiryDate) : job.expiryDate) : null,
        websiteCheckDate: job.websiteCheckDate ? (job.websiteCheckDate instanceof Date ? admin.firestore.Timestamp.fromDate(job.websiteCheckDate) : job.websiteCheckDate)
          : null,
      });
      ids.push(docRef.id);
    }

    functions.logger.info(`[FIRESTORE] Saved ${ids.length} matched jobs for user ${userId}`);
    return ids;
  } catch (error) {
    functions.logger.error('[FIRESTORE] Error saving matched jobs:', error);
    throw error;
  }
}

/**
 * Obtiene empleos limpios válidos
 */
export async function getValidCleanJobs(pageSize: number = 100): Promise<CleanJob[]> {
  try {
    const snapshot = await db
      .collection('jobs_clean')
      .where('isValid', '==', true)
      .orderBy('createdAt', 'desc')
      .limit(pageSize)
      .get();

    return snapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        fetchedAt: data.fetchedAt?.toDate?.() || new Date(),
        createdAt: data.createdAt?.toDate?.() || new Date(),
        validatedAt: data.validatedAt?.toDate?.() || new Date(),
        postedDate: data.postedDate?.toDate?.() || undefined,
        expiryDate: data.expiryDate?.toDate?.() || undefined,
        websiteCheckDate: data.websiteCheckDate?.toDate?.() || undefined,
      } as CleanJob;
    });
  } catch (error) {
    functions.logger.error('[FIRESTORE] Error getting valid clean jobs:', error);
    return [];
  }
}

/**
 * Obtiene empleos personalizados para un usuario
 */
export async function getMatchedJobsForUser(
  userId: string,
  pageSize: number = 50
): Promise<MatchedJob[]> {
  try {
    const snapshot = await db
      .collection('jobs_matched')
      .where('userId', '==', userId)
      .orderBy('matchScore', 'desc')
      .limit(pageSize)
      .get();

    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as MatchedJob[];
  } catch (error) {
    functions.logger.error(`[FIRESTORE] Error getting matched jobs for user ${userId}:`, error);
    return [];
  }
}

/**
 * Guarda preferencias de usuario
 */
export async function saveUserPreferences(preferences: UserPreferencesDoc): Promise<void> {
  try {
    await db
      .collection('user_preferences')
      .doc(preferences.userId)
      .set({
        ...preferences,
        updatedAt: preferences.updatedAt
          ? preferences.updatedAt instanceof Date
            ? admin.firestore.Timestamp.fromDate(preferences.updatedAt)
            : preferences.updatedAt
          : null,
        createdAt: preferences.createdAt
          ? preferences.createdAt instanceof Date
            ? admin.firestore.Timestamp.fromDate(preferences.createdAt)
            : preferences.createdAt
          : null,
      });

    functions.logger.info(`[FIRESTORE] Saved preferences for user ${preferences.userId}`);
  } catch (error) {
    functions.logger.error('[FIRESTORE] Error saving user preferences:', error);
    throw error;
  }
}

/**
 * Obtiene preferencias de usuario
 */
export async function getUserPreferences(userId: string): Promise<UserPreferencesDoc | null> {
  try {
    const docSnap = await db.collection('user_preferences').doc(userId).get();

    if (!docSnap.exists) {
      return null;
    }

    const data = docSnap.data();
    return {
      ...data,
      updatedAt: data!.updatedAt?.toDate?.() || new Date(),
      createdAt: data!.createdAt?.toDate?.() || new Date(),
    } as UserPreferencesDoc;
  } catch (error) {
    functions.logger.error(`[FIRESTORE] Error getting preferences for user ${userId}:`, error);
    return null;
  }
}

/**
 * Obtiene el estado de sincronización
 */
export async function getSyncStatus(sourceId: string): Promise<SyncStatus | null> {
  try {
    const docSnap = await db.collection('sync_status').doc(sourceId).get();

    if (!docSnap.exists) {
      return null;
    }

    const data = docSnap.data();
    return {
      ...data,
      lastSyncTime: data!.lastSyncTime?.toDate?.() || new Date(),
      nextSyncTime: data!.nextSyncTime?.toDate?.() || new Date(),
    } as SyncStatus;
  } catch (error) {
    functions.logger.error(`[FIRESTORE] Error getting sync status:`, error);
    return null;
  }
}

/**
 * Actualiza el estado de sincronización
 */
export async function updateSyncStatus(status: SyncStatus): Promise<void> {
  try {
    await db
      .collection('sync_status')
      .doc(status.id)
      .set({
        ...status,
        lastSyncTime:
          status.lastSyncTime instanceof Date ? admin.firestore.Timestamp.fromDate(status.lastSyncTime) : status.lastSyncTime,
        nextSyncTime: status.nextSyncTime
          ? status.nextSyncTime instanceof Date
            ? admin.firestore.Timestamp.fromDate(status.nextSyncTime)
            : status.nextSyncTime
          : null,
      });

    functions.logger.info(`[FIRESTORE] Updated sync status for source ${status.sourceName}`);
  } catch (error) {
    functions.logger.error('[FIRESTORE] Error updating sync status:', error);
    throw error;
  }
}
