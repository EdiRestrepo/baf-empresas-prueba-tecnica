import { Movimiento, ResumenMoneda } from '../core/api/api.models';
import {
  LIMITE_PAGINA_DEFECTO,
  LIMITE_PAGINA_MAXIMO,
  RANGO_MAX_DIAS,
  TEXTO_BUSQUEDA_MIN,
} from '../core/config/app.constants';
import { centavosATexto, textoACentavos } from '../core/format/dinero';
import { diasInclusive, esFechaIso } from '../core/format/fechas';
import { MockRequest, MockResponse, errorApi, respuesta } from './mock-api.types';

const MONEDAS_RESUMEN = ['COP', 'USD'] as const;

interface Consulta {
  desde: string;
  hasta: string;
  texto: string;
  limite: number;
  idCursor: string | null;
}

function codificarCursor(id: string): string {
  return btoa(JSON.stringify({ p: id }));
}

function decodificarCursor(cursor: string): string | null {
  try {
    const { p } = JSON.parse(atob(cursor)) as { p?: unknown };
    return typeof p === 'string' ? p : null;
  } catch {
    return null;
  }
}

function validarRango(desde: string, hasta: string): string | null {
  if (!esFechaIso(desde) || !esFechaIso(hasta) || hasta < desde) {
    return 'Los parámetros desde y hasta son obligatorios (AAAA-MM-DD) y desde no puede ser posterior a hasta.';
  }
  return diasInclusive(desde, hasta) > RANGO_MAX_DIAS ? `El rango máximo es de ${RANGO_MAX_DIAS} días.` : null;
}

function validarLimite(limite: number): string | null {
  const valido = Number.isInteger(limite) && limite >= 1 && limite <= LIMITE_PAGINA_MAXIMO;
  return valido ? null : `El límite debe estar entre 1 y ${LIMITE_PAGINA_MAXIMO}.`;
}

function leerConsulta(parametros: Record<string, string>): Consulta | string {
  const { desde = '', hasta = '', texto = '', cursor, limite } = parametros;
  const limiteNumerico = limite === undefined ? LIMITE_PAGINA_DEFECTO : Number(limite);
  const idCursor = cursor ? decodificarCursor(cursor) : null;
  const textoCorto = texto !== '' && texto.length < TEXTO_BUSQUEDA_MIN;
  const error =
    validarRango(desde, hasta) ??
    (textoCorto ? `El texto de búsqueda requiere al menos ${TEXTO_BUSQUEDA_MIN} caracteres.` : null) ??
    validarLimite(limiteNumerico) ??
    (cursor && !idCursor ? 'El cursor no es válido.' : null);
  return error ?? { desde, hasta, texto: texto.toLowerCase(), limite: limiteNumerico, idCursor };
}

function coincide(movimiento: Movimiento, consulta: Consulta): boolean {
  const { fechaTransaccion, descripcion, referencia } = movimiento;
  if (fechaTransaccion < consulta.desde || fechaTransaccion > consulta.hasta) {
    return false;
  }
  return (
    !consulta.texto ||
    descripcion.toLowerCase().includes(consulta.texto) ||
    referencia.toLowerCase().includes(consulta.texto)
  );
}

/** Totales en centavos enteros para evitar errores de coma flotante. Complejidad O(n). */
function calcularResumen(filtrados: Movimiento[]): ResumenMoneda[] {
  return MONEDAS_RESUMEN.map((moneda) => {
    let cantidad = 0;
    let debitos = 0;
    let creditos = 0;
    for (const movimiento of filtrados) {
      if (movimiento.moneda !== moneda) continue;
      cantidad++;
      const centavos = textoACentavos(movimiento.monto);
      if (movimiento.naturaleza === 'D') debitos += centavos;
      else creditos += centavos;
    }
    return { moneda, cantidad, totalDebitos: centavosATexto(debitos), totalCreditos: centavosATexto(creditos) };
  }).filter((resumen) => resumen.cantidad > 0);
}

export function manejarMovimientos(req: MockRequest, todos: Movimiento[]): MockResponse {
  const consulta = leerConsulta(req.parametros);
  if (typeof consulta === 'string') {
    return errorApi(400, 'PARAMETROS_INVALIDOS', consulta);
  }
  const filtrados = todos.filter((movimiento) => coincide(movimiento, consulta));
  const inicio = consulta.idCursor ? filtrados.findIndex((m) => m.id > consulta.idCursor!) : 0;
  const pagina = inicio < 0 ? [] : filtrados.slice(inicio, inicio + consulta.limite);
  const hayMas = inicio >= 0 && inicio + consulta.limite < filtrados.length;
  return respuesta(200, {
    movimientos: pagina,
    siguienteCursor: hayMas ? codificarCursor(pagina[pagina.length - 1].id) : null,
    resumen: calcularResumen(filtrados),
  });
}
