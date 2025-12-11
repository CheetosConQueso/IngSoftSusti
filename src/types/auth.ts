// old path: src/services/auth.ts
// new path: src/types/auth.ts
// Comentario: Tipos relacionados con la autenticación y la sesión del usuario.

export type Role = 'user' | 'admin' | 'recruiter' | null;

export interface UserSession {
  uid: string;
  email: string;
  role: Role;
  profileComplete?: boolean;
}
