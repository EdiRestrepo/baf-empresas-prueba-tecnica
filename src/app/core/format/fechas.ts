const MS_POR_DIA = 86_400_000;
const PATRON_FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;

function aMilisegundosUtc(fecha: string): number {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return Date.UTC(anio, mes - 1, dia);
}

export function esFechaIso(fecha: string): boolean {
  if (!PATRON_FECHA_ISO.test(fecha)) {
    return false;
  }
  return new Date(aMilisegundosUtc(fecha)).toISOString().startsWith(fecha);
}

/** Cantidad de días del rango, contando ambos extremos. */
export function diasInclusive(desde: string, hasta: string): number {
  return Math.round((aMilisegundosUtc(hasta) - aMilisegundosUtc(desde)) / MS_POR_DIA) + 1;
}

export function formatearFecha(fecha: string): string {
  const [anio, mes, dia] = fecha.split('-');
  return `${dia}/${mes}/${anio}`;
}
