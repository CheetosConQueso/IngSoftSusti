import { DecodedIdToken } from 'firebase-admin/auth';

// Este archivo utiliza "declaration merging" de TypeScript para extender una interfaz existente.
// En este caso, estamos añadiendo una propiedad opcional `user` a la interfaz `Request`
// del paquete `express`.

declare global {
  namespace Express {
    export interface Request {
      user?: DecodedIdToken;
    }
  }
}
