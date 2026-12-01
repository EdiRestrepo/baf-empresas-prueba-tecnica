import {
  LIMITE_TRANSACCIONAL_CENTAVOS,
  LONGITUD_CONCEPTO_MAX,
  LONGITUD_CUENTA,
  LONGITUD_NOMBRE_MAX,
  LONGITUD_NOMBRE_MIN,
  LONGITUD_OTP,
} from '../../core/config/app.constants';
import { centavosATexto, formatearMonto } from '../../core/format/dinero';

/** Texto de error por clave de validador. Cada mensaje dice qué corregir, no solo qué falló. */
export const MENSAJES_VALIDACION: Record<string, string> = {
  required: 'Este campo es obligatorio.',
  cuentaFormato: `Escriba exactamente ${LONGITUD_CUENTA} dígitos, sin guiones ni espacios.`,
  noCoincide: 'Las cuentas no coinciden. Escriba la cuenta de nuevo, sin pegar.',
  documentoFormato: 'Escriba solo dígitos, sin puntos ni guion: CC y CE de 6 a 10, NIT de 9 a 10.',
  nombreFormato: `Escriba entre ${LONGITUD_NOMBRE_MIN} y ${LONGITUD_NOMBRE_MAX} caracteres; solo letras, números y . , & ' -`,
  montoFormato: 'Use punto para miles y coma para decimales. Ejemplo: 12.500.000,50',
  montoCero: 'El monto debe ser mayor que cero.',
  montoLimite: `El monto supera el límite transaccional de ${formatearMonto(centavosATexto(LIMITE_TRANSACCIONAL_CENTAVOS), 'COP')}.`,
  conceptoLargo: `El concepto admite hasta ${LONGITUD_CONCEPTO_MAX} caracteres.`,
  maxlength: `Máximo ${LONGITUD_NOMBRE_MAX} caracteres.`,
  minlength: `Mínimo ${LONGITUD_NOMBRE_MIN} caracteres.`,
  otpFormato: `El código de Token Andino tiene ${LONGITUD_OTP} dígitos.`,
};
