/**
 * Contiene middlewares y funciones relacionadas con la autenticación
 * y autorización de usuarios.
 */
import { logger } from 'firebase-functions';
import * as admin from 'firebase-admin';
import { Request, Response, NextFunction } from 'express';

/**
 * Middleware para verificar que el usuario autenticado tiene el rol de administrador.
 * Se basa en los Custom Claims de Firebase Auth.
 */
export const requireAdmin = async (req: Request, res: Response, next: NextFunction) => {
  if (!req.headers.authorization || !req.headers.authorization.startsWith('Bearer ')) {
    res.status(401).send('Unauthorized: No token provided.');
    return;
  }
  const idToken = req.headers.authorization.split('Bearer ')[1];

  try {
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    // Hacemos un "type assertion" para verificar de forma segura el custom claim 'admin'.
    // Esto es más explícito y seguro que suprimir el error.
    if ((decodedToken as { admin?: boolean }).admin === true) {
      // Asignamos el token decodificado a `req.user`. Esto es posible y seguro gracias
      // a la extensión de la interfaz Request definida en `src/types/express.d.ts`.
      req.user = decodedToken;
      return next();
    } else {
      res.status(403).send('Forbidden: User is not an admin.');
      return;
    }
  } catch (error) {
    logger.error('Error verifying admin token:', error);
    res.status(403).send('Forbidden: Invalid token.');
    return;
  }
};

// Función de utilidad para establecer un custom claim (ejecutar manualmente o desde un panel seguro)
export async function grantAdminRole(email: string): Promise<void> {
  const user = await admin.auth().getUserByEmail(email);
  await admin.auth().setCustomUserClaims(user.uid, { admin: true });
  logger.info(`Successfully granted admin role to ${email}`);
}
