import { Moneda, Movimiento, Naturaleza } from '../core/api/api.models';
import { centavosATexto } from '../core/format/dinero';
import { Aleatorio, banderasExactas, crearPrng, elegir, enteroEntre } from './prng';

export const TOTAL_MOVIMIENTOS = 50_000;
export const TOTAL_USD = 4_000;
export const TOTAL_DEBITOS = 35_000;
const SEMILLA = 20261019;
const DIAS_DEL_MES = 31;
const MES_INDICE_OCTUBRE = 9;
const ANIO = 2026;
const DOMINGO = 0;
const SABADO = 6;

const RANGO_CENTAVOS: Record<Moneda, { minimo: number; maximo: number }> = {
  COP: { minimo: 100_000, maximo: 8_000_000_000 },
  USD: { minimo: 5_000, maximo: 12_000_000 },
};

const DESCRIPCIONES: Record<Moneda, Record<Naturaleza, readonly string[]>> = {
  COP: {
    C: ['Recaudo PSE', 'Transferencia recibida'],
    D: ['Pago proveedor', 'Pago nómina', 'Comisión transferencia', 'GMF 4x1000'],
  },
  USD: {
    C: ['Abono exportación', 'Transferencia recibida'],
    D: ['Pago proveedor exterior', 'Pago proveedor'],
  },
};

const rellenar = (numero: number, largo: number) => String(numero).padStart(largo, '0');

const REFERENCIAS: Record<string, (fecha: string, secuencia: number) => string> = {
  'Recaudo PSE': (_f, n) => `PSE-${rellenar(n, 8)}`,
  'Transferencia recibida': (f, n) => `TRR-${f}-${rellenar(n, 6)}`,
  'Pago proveedor': (f, n) => `TRF-${f}-${rellenar(n, 6)}`,
  'Pago nómina': (_f, n) => `NOM-${rellenar(n, 6)}`,
  'Comisión transferencia': (_f, n) => `COM-${rellenar(n, 6)}`,
  'GMF 4x1000': (_f, n) => `GMF-${rellenar(n, 6)}`,
  'Abono exportación': (f, n) => `SWF-${f}-${rellenar(n % 10_000, 4)}`,
  'Pago proveedor exterior': (f, n) => `SWF-${f}-${rellenar(n % 10_000, 4)}`,
};

interface FechasDelDia {
  transaccion: string;
  contable: string;
}

/** Sábado y domingo se contabilizan el lunes siguiente. */
function calcularFechasDelMes(): FechasDelDia[] {
  return Array.from({ length: DIAS_DEL_MES }, (_, indice) => {
    const dia = indice + 1;
    const fecha = new Date(Date.UTC(ANIO, MES_INDICE_OCTUBRE, dia));
    const diaSemana = fecha.getUTCDay();
    const desfase = diaSemana === SABADO ? 2 : diaSemana === DOMINGO ? 1 : 0;
    const contable = new Date(Date.UTC(ANIO, MES_INDICE_OCTUBRE, dia + desfase));
    return { transaccion: fecha.toISOString().slice(0, 10), contable: contable.toISOString().slice(0, 10) };
  });
}

function crearMovimiento(
  indice: number,
  moneda: Moneda,
  naturaleza: Naturaleza,
  fechas: FechasDelDia,
  azar: Aleatorio,
): Movimiento {
  const descripcion = elegir(azar, DESCRIPCIONES[moneda][naturaleza]);
  const { minimo, maximo } = RANGO_CENTAVOS[moneda];
  const fechaCompacta = fechas.transaccion.replaceAll('-', '');
  return {
    id: `MOV-${rellenar(indice + 1, 6)}`,
    fechaContable: fechas.contable,
    fechaTransaccion: fechas.transaccion,
    descripcion,
    referencia: REFERENCIAS[descripcion](fechaCompacta, indice + 1),
    naturaleza,
    monto: centavosATexto(enteroEntre(azar, minimo, maximo)),
    moneda,
  };
}

/** Orden ascendente por id; la fecha crece con el id, así que el orden por fecha es el mismo. */
export function generarMovimientos(): Movimiento[] {
  const azar = crearPrng(SEMILLA);
  const fechasPorDia = calcularFechasDelMes();
  const esUsd = banderasExactas(TOTAL_MOVIMIENTOS, TOTAL_USD, azar);
  const esDebito = banderasExactas(TOTAL_MOVIMIENTOS, TOTAL_DEBITOS, azar);
  return Array.from({ length: TOTAL_MOVIMIENTOS }, (_, indice) => {
    const dia = Math.floor((indice * DIAS_DEL_MES) / TOTAL_MOVIMIENTOS);
    const moneda: Moneda = esUsd[indice] ? 'USD' : 'COP';
    const naturaleza: Naturaleza = esDebito[indice] ? 'D' : 'C';
    return crearMovimiento(indice, moneda, naturaleza, fechasPorDia[dia], azar);
  });
}

let cache: Movimiento[] | null = null;

export function obtenerMovimientos(): Movimiento[] {
  cache ??= generarMovimientos();
  return cache;
}
