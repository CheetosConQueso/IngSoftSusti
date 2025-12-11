import { Role } from './auth';

/**
 * Representa el perfil de un usuario tal como se almacena en la colección `users` de Firestore.
 */
export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  role: Role;
  // Aquí se pueden añadir más campos del perfil en el futuro, por ejemplo:
  // photoURL?: string;
  // preferences?: UserPreferences;
}