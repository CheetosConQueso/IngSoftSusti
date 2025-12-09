/**
 * Contiene middlewares y funciones relacionadas con la autenticación
 * y autorización de usuarios.
 */
import { logger } from 'firebase-functions';
import * as admin from 'firebase-admin';
import { Request, Response, NextFunction } from 'express';
import { onCall, HttpsError } from 'firebase-functions/v2/https';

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
  } catch (error: unknown) {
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

/**
 * Función Callable para permitir que un administrador conceda el rol de administrador a otro usuario.
 */
export const grantAdminRoleCallable = onCall(async (data, context) => {
  // Asegurarse de que el usuario que llama es un administrador.
  if (context.auth?.token.admin !== true) {
    throw new HttpsError(
      'permission-denied',
      'Se requiere autenticación de administrador para realizar esta acción.'
    );
  }

  const email = data.email;
  if (!email || typeof email !== 'string') {
    throw new HttpsError('invalid-argument', 'La función debe ser llamada con el argumento "email".');
  }

  try {
    await grantAdminRole(email);
    logger.info(`Admin role granted to ${email} by ${context.auth?.token.email}`);
    return { success: true, message: `Rol de administrador concedido a ${email}.` };
  } catch (error) {
    logger.error(`Error granting admin role to ${email}:`, error);
    throw new HttpsError('internal', 'Ocurrió un error al conceder el rol de administrador.');
  }
});
