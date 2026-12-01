import { HttpErrorResponse } from '@angular/common/http';
import { ErrorApi } from './api.models';

export interface ErrorPresentable {
  mensaje: string;
  reintentable: boolean;
}

const ESTADO_SIN_CONEXION = 0;
const ESTADO_PETICION_INVALIDA = 400;
const ESTADO_SESION_VENCIDA = 401;
const ESTADO_LIMITE = 429;

function esperaIndicada(error: HttpErrorResponse): string {
  const segundos = error.headers?.get('Retry-After');
  return segundos ? ` Espere ${segundos} segundos antes de intentar de nuevo.` : '';
}

/** Convierte un fallo HTTP en un mensaje para el usuario, sin exponer detalles internos. */
export function describirError(error: unknown): ErrorPresentable {
  const http = error instanceof HttpErrorResponse ? error : null;
  switch (http?.status) {
    case ESTADO_SIN_CONEXION:
      return { mensaje: 'No hay conexión con el servidor. Revise su red e intente de nuevo.', reintentable: true };
    case ESTADO_PETICION_INVALIDA:
      return { mensaje: (http!.error as ErrorApi | null)?.mensaje ?? 'La consulta no es válida.', reintentable: false };
    case ESTADO_SESION_VENCIDA:
      return { mensaje: 'Su sesión venció. Ingrese de nuevo para continuar.', reintentable: false };
    case ESTADO_LIMITE:
      return { mensaje: `Hay demasiadas consultas en curso.${esperaIndicada(http!)}`, reintentable: true };
    default:
      return { mensaje: 'El servicio no pudo atender la consulta. Intente de nuevo en unos minutos.', reintentable: true };
  }
}
