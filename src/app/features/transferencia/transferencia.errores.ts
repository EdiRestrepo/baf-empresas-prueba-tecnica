import { HttpErrorResponse } from '@angular/common/http';
import { ErrorApi } from '../../core/api/api.models';

/**
 * - rechazada: el banco NO aplicó la transferencia; se vuelve al formulario y la próxima será una operación nueva.
 * - reintentable: se puede reenviar la MISMA operación (misma Idempotency-Key) sin riesgo de duplicarla.
 */
export type FalloEnvio =
  | { tipo: 'rechazada'; mensaje: string; limpiarOtp: boolean }
  | { tipo: 'reintentable'; mensaje: string };

const NO_SE_REALIZO = 'La transferencia NO se realizó.';
const ESTADO_SESION_VENCIDA = 401;
const ESTADO_LIMITE = 429;
const ESTADO_MINIMO_SERVIDOR = 500;
const ESTADO_UNPROCESSABLE = 422;

const MENSAJES_422: Record<string, string> = {
  OTP_INVALIDO: `El código del Token Andino no es válido o ya venció. ${NO_SE_REALIZO} Genere un código nuevo en la aplicación y escríbalo de nuevo.`,
  FONDOS_INSUFICIENTES: `La cuenta de origen no tiene fondos suficientes. ${NO_SE_REALIZO} Reduzca el monto o consulte su saldo.`,
  LIMITE_EXCEDIDO: `El monto supera el límite transaccional pactado con el banco. ${NO_SE_REALIZO} Ingrese un monto menor.`,
  CUENTA_DESTINO_INVALIDA: `La cuenta destino no existe o no puede recibir la transferencia. ${NO_SE_REALIZO} Verifíquela con el beneficiario.`,
};
const MENSAJE_RECHAZO_GENERICO = `No se pudo procesar la solicitud. ${NO_SE_REALIZO} Revise los datos e intente de nuevo; si persiste, contacte a soporte.`;
const MENSAJE_SESION = `Su sesión venció. ${NO_SE_REALIZO} Inicie sesión de nuevo; lo que escribió sigue en pantalla mientras no recargue la página.`;
const MENSAJE_SIN_CONFIRMACION =
  'No recibimos confirmación del banco, así que la transferencia PUEDE haberse realizado. ' +
  'No cree una transferencia nueva. Pulse «Reintentar envío»: es seguro, el banco reconoce que es la misma operación y no la duplica. ' +
  'También puede verificarla en Consulta de movimientos.';

function mensajeLimite(error: HttpErrorResponse): string {
  const espera = error.headers?.get('Retry-After');
  const sufijo = espera ? `Espere ${espera} segundos y pulse «Reintentar envío».` : 'Espere un momento y pulse «Reintentar envío».';
  return `Se superó el límite de peticiones. ${NO_SE_REALIZO} ${sufijo}`;
}

/** Decide qué le decimos al usuario y qué puede hacer; los timeouts y fallos de red se tratan como «resultado desconocido». */
export function interpretarFallo(error: unknown): FalloEnvio {
  if (!(error instanceof HttpErrorResponse) || error.status === 0 || error.status >= ESTADO_MINIMO_SERVIDOR) {
    return { tipo: 'reintentable', mensaje: MENSAJE_SIN_CONFIRMACION };
  }
  if (error.status === ESTADO_LIMITE) {
    return { tipo: 'reintentable', mensaje: mensajeLimite(error) };
  }
  if (error.status === ESTADO_SESION_VENCIDA) {
    return { tipo: 'rechazada', mensaje: MENSAJE_SESION, limpiarOtp: true };
  }
  const codigo = (error.error as ErrorApi | null)?.codigo ?? '';
  const mensaje = error.status === ESTADO_UNPROCESSABLE ? MENSAJES_422[codigo] : undefined;
  return { tipo: 'rechazada', mensaje: mensaje ?? MENSAJE_RECHAZO_GENERICO, limpiarOtp: true };
}
