/**
 * Define los roles de usuario permitidos en la aplicación.
 */
export type Role = 'admin' | 'user' | 'recruiter' | null;

/**
 * Representa la sesión del usuario actual, combinando datos de Authentication y Firestore.
 */
export interface UserSession {
  uid: string;
  email: string | null;
  name: string;
  role: Role;
}