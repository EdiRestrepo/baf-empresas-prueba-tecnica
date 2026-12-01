const CUENTA_VISIBLE = 4;
const CARACTER_MASCARA = 'X';

/** Deja visibles solo los últimos dígitos; es lo único que debe llegar a pantallas de comprobante o registros. */
export function enmascararCuenta(cuenta: string): string {
  const oculto = Math.max(0, cuenta.length - CUENTA_VISIBLE);
  return CARACTER_MASCARA.repeat(oculto) + cuenta.slice(oculto);
}
