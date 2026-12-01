import { LIMITE_TRANSACCIONAL_CENTAVOS } from '../core/config/app.constants';
import { centavosATexto, textoACentavos } from '../core/format/dinero';
import { MockRequest, MockResponse, errorApi, respuesta } from './mock-api.types';

export const SALDO_SIMULADO_CENTAVOS = 4_000_000_000;
const OTP_RECHAZADO = '000000';
const SUFIJO_CUENTA_INVALIDA = '0000';
const PATRON_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PATRON_CUENTA = /^\d{11}$/;
const PATRON_MONTO = /^\d+\.\d{2}$/;
const PATRON_OTP = /^\d{6}$/;

interface CuerpoTransferencia {
  cuentaOrigen: string;
  cuentaDestino: string;
  tipoDocumentoBeneficiario: string;
  numeroDocumentoBeneficiario: string;
  nombreBeneficiario: string;
  monto: string;
  moneda: string;
  concepto: string;
  otp: string;
}

export interface TransferenciaAplicada {
  idTransferencia: string;
  estado: 'APLICADA' | 'EN_PROCESO';
  fechaHora: string;
}

interface RegistroIdempotente {
  cuerpo: string;
  resultado: TransferenciaAplicada;
}

/** Memoria del "core": una clave de idempotencia ya procesada devuelve el resultado original. */
export class RegistroTransferencias {
  private readonly porClave = new Map<string, RegistroIdempotente>();
  private secuencia = 811;

  obtener(clave: string): RegistroIdempotente | undefined {
    return this.porClave.get(clave);
  }

  aplicar(clave: string, cuerpo: string, ahora: number): TransferenciaAplicada {
    const fecha = new Date(ahora).toISOString();
    const id = `TRF-${fecha.slice(0, 10).replaceAll('-', '')}-${String(++this.secuencia).padStart(6, '0')}`;
    const resultado: TransferenciaAplicada = { idTransferencia: id, estado: 'APLICADA', fechaHora: fecha };
    this.porClave.set(clave, { cuerpo, resultado });
    return resultado;
  }
}

function esCuerpoValido(cuerpo: unknown): cuerpo is CuerpoTransferencia {
  const c = cuerpo as Partial<CuerpoTransferencia> | null;
  return (
    !!c &&
    PATRON_CUENTA.test(c.cuentaDestino ?? '') &&
    PATRON_MONTO.test(c.monto ?? '') &&
    PATRON_OTP.test(c.otp ?? '') &&
    !!c.nombreBeneficiario &&
    !!c.numeroDocumentoBeneficiario &&
    (c.concepto ?? '').length <= 80
  );
}

function validarNegocio(cuerpo: CuerpoTransferencia): MockResponse | null {
  const centavos = textoACentavos(cuerpo.monto);
  if (cuerpo.otp === OTP_RECHAZADO) return errorApi(422, 'OTP_INVALIDO', 'El código del Token Andino no es válido.');
  if (cuerpo.cuentaDestino.endsWith(SUFIJO_CUENTA_INVALIDA)) {
    return errorApi(422, 'CUENTA_DESTINO_INVALIDA', 'La cuenta destino no existe.');
  }
  if (cuerpo.moneda === 'COP' && centavos > LIMITE_TRANSACCIONAL_CENTAVOS) {
    return errorApi(422, 'LIMITE_EXCEDIDO', `El monto supera el límite transaccional de ${centavosATexto(LIMITE_TRANSACCIONAL_CENTAVOS)}.`);
  }
  return centavos > SALDO_SIMULADO_CENTAVOS ? errorApi(422, 'FONDOS_INSUFICIENTES', 'Fondos insuficientes.') : null;
}

export function manejarTransferencia(req: MockRequest, registro: RegistroTransferencias, ahora: number): MockResponse {
  const clave = req.cabeceras['idempotency-key'] ?? '';
  if (!PATRON_UUID.test(clave)) {
    return errorApi(400, 'IDEMPOTENCY_KEY_INVALIDA', 'La cabecera Idempotency-Key debe ser un UUID.');
  }
  if (!esCuerpoValido(req.cuerpo)) {
    return errorApi(400, 'CUERPO_INVALIDO', 'El cuerpo de la transferencia no es válido.');
  }
  const cuerpoTexto = JSON.stringify(req.cuerpo);
  const previo = registro.obtener(clave);
  if (previo) {
    return previo.cuerpo === cuerpoTexto
      ? respuesta(200, previo.resultado)
      : errorApi(409, 'IDEMPOTENCY_KEY_CONFLICTO', 'La clave ya se usó con otro cuerpo.');
  }
  return validarNegocio(req.cuerpo) ?? respuesta(201, registro.aplicar(clave, cuerpoTexto, ahora));
}
