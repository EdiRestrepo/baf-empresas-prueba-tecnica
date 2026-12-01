const CENTAVOS_POR_UNIDAD = 100;
const DECIMALES = 2;
const SEPARADOR_MILES = '.';
const SEPARADOR_DECIMAL = ',';
const PATRON_MILES = /\B(?=(\d{3})+(?!\d))/g;

export function centavosATexto(centavos: number): string {
  const entero = Math.floor(centavos / CENTAVOS_POR_UNIDAD);
  const fraccion = String(centavos % CENTAVOS_POR_UNIDAD).padStart(DECIMALES, '0');
  return `${entero}.${fraccion}`;
}

export function textoACentavos(monto: string): number {
  const [entero, fraccion = ''] = monto.split('.');
  return Number(entero) * CENTAVOS_POR_UNIDAD + Number(fraccion.padEnd(DECIMALES, '0'));
}

/** Formato colombiano con código de moneda, operando sobre el texto para no perder precisión. */
export function formatearMonto(monto: string, moneda: string): string {
  const [entero, fraccion = '00'] = monto.split('.');
  const agrupado = entero.replace(PATRON_MILES, SEPARADOR_MILES);
  return `${agrupado}${SEPARADOR_DECIMAL}${fraccion} ${moneda}`;
}
