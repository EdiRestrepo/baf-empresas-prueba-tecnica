import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import {
  LIMITE_TRANSACCIONAL_CENTAVOS,
  LONGITUD_CONCEPTO_MAX,
  LONGITUD_CUENTA,
  LONGITUD_OTP,
} from '../../core/config/app.constants';
import { textoACentavos } from '../../core/format/dinero';
import { TipoDocumento } from './transferencia.models';

const PATRON_CUENTA = new RegExp(`^\\d{${LONGITUD_CUENTA}}$`);
const PATRON_OTP = new RegExp(`^\\d{${LONGITUD_OTP}}$`);
const PATRON_SOLO_DIGITOS = /^\d+$/;
const PATRON_NOMBRE = /^[\p{L}\p{N}][\p{L}\p{N} .,&'-]*$/u;
// Punto como separador de miles y coma como decimal (formato colombiano).
const PATRON_MONTO_CO = /^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/;
const CEROS_INICIALES = /^0+(?=\d)/;
const DECIMALES = 2;
const LONGITUD_DOCUMENTO: Record<TipoDocumento, { min: number; max: number }> = {
  CC: { min: 6, max: 10 },
  CE: { min: 6, max: 10 },
  NIT: { min: 9, max: 10 },
};

const estaVacio = (valor: unknown): boolean => valor === null || valor === undefined || String(valor).trim() === '';

export function normalizarOtp(valor: string): string {
  return valor.replace(/\s+/g, '');
}

/** Convierte «12.500.000,50» al texto decimal del contrato («12500000.50»); null si el formato no es válido. */
export function parsearMontoCop(texto: string): string | null {
  const limpio = texto.trim();
  if (!PATRON_MONTO_CO.test(limpio)) return null;
  const [entero, decimales = ''] = limpio.replaceAll('.', '').split(',');
  return `${entero.replace(CEROS_INICIALES, '')}.${decimales.padEnd(DECIMALES, '0')}`;
}

export const obligatorio: ValidatorFn = (c) => (estaVacio(c.value) ? { required: true } : null);

export const cuentaValida: ValidatorFn = (c) =>
  estaVacio(c.value) || PATRON_CUENTA.test(c.value) ? null : { cuentaFormato: true };

export function coincideCon(otroCampo: string): ValidatorFn {
  return (c: AbstractControl): ValidationErrors | null => {
    if (estaVacio(c.value)) return null;
    return c.value === c.parent?.get(otroCampo)?.value ? null : { noCoincide: true };
  };
}

export const documentoValido: ValidatorFn = (c) => {
  const tipo = c.parent?.get('tipoDocumento')?.value as TipoDocumento | '';
  if (estaVacio(c.value) || !tipo) return null;
  const { min, max } = LONGITUD_DOCUMENTO[tipo];
  const valido = PATRON_SOLO_DIGITOS.test(c.value) && c.value.length >= min && c.value.length <= max;
  return valido ? null : { documentoFormato: true };
};

export const nombreValido: ValidatorFn = (c) =>
  estaVacio(c.value) || PATRON_NOMBRE.test(c.value.trim()) ? null : { nombreFormato: true };

export const conceptoValido: ValidatorFn = (c) =>
  String(c.value ?? '').length > LONGITUD_CONCEPTO_MAX ? { conceptoLargo: true } : null;

export const montoValido: ValidatorFn = (c) => {
  if (estaVacio(c.value)) return null;
  const monto = parsearMontoCop(c.value);
  if (!monto) return { montoFormato: true };
  const centavos = textoACentavos(monto);
  if (centavos <= 0) return { montoCero: true };
  return centavos > LIMITE_TRANSACCIONAL_CENTAVOS ? { montoLimite: true } : null;
};

export const otpValido: ValidatorFn = (c) =>
  estaVacio(c.value) || PATRON_OTP.test(normalizarOtp(c.value)) ? null : { otpFormato: true };
