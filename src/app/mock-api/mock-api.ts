import { API_BASE, CUENTA_CONSULTA } from '../core/config/app.constants';
import { Movimiento } from '../core/api/api.models';
import { obtenerMovimientos } from './movimientos.generator';
import { manejarMovimientos } from './movimientos.handler';
import { MockConfig, MockRequest, MockResponse, errorApi, respuesta } from './mock-api.types';
import { RegistroTransferencias, manejarTransferencia } from './transferencias.handler';

export const SESION_TTL_SEGUNDOS = 300;
export const LIMITE_PETICIONES_POR_MINUTO = 60;
const VENTANA_LIMITE_MS = 60_000;
const REINTENTO_FORZADO_SEG = 5;
const MS_POR_SEGUNDO = 1_000;
const CABECERA_SESION = 'x-sesion-expira-en';
const PATRON_MOVIMIENTOS = /^\/cuentas\/([\d-]+)\/movimientos$/;

/**
 * Simula la API de BAF según el contrato de /api/v1. Es una clase pura (sin Angular):
 * recibe una petición y devuelve una respuesta, lo que la hace fácil de probar.
 */
export class MockApi {
  private ultimaActividad: number;
  private peticiones: number[] = [];
  private readonly transferencias = new RegistroTransferencias();

  constructor(
    private readonly ahora: () => number = Date.now,
    readonly tokenCsrf: string = crypto.randomUUID(),
    private readonly movimientos: () => Movimiento[] = obtenerMovimientos,
  ) {
    this.ultimaActividad = ahora();
  }

  procesar(req: MockRequest, config: MockConfig): MockResponse {
    const resultado = this.resolver(req, config);
    const restante = resultado.estado === 401 ? 0 : config.ttlSesionSeg;
    return { ...resultado, cabeceras: { ...resultado.cabeceras, [CABECERA_SESION]: String(restante) } };
  }

  private resolver(req: MockRequest, config: MockConfig): MockResponse {
    const rechazo = this.rechazoPrevio(req, config);
    if (rechazo) return rechazo;
    this.ultimaActividad = this.ahora();
    const resultado = this.enrutar(req);
    // El core aplica la operación, pero el gateway corta a los 15 s: el cliente solo ve 504.
    const sinRespuesta = config.errorForzado === 'TIMEOUT_504' && resultado.estado < 300;
    return sinRespuesta ? errorApi(504, 'GATEWAY_TIMEOUT', 'El core no respondió a tiempo.') : resultado;
  }

  private rechazoPrevio(req: MockRequest, config: MockConfig): MockResponse | null {
    return (
      this.limitarPeticiones() ??
      this.errorForzado(config) ??
      this.verificarSesion(config) ??
      this.verificarCsrf(req)
    );
  }

  private limitarPeticiones(): MockResponse | null {
    const ahora = this.ahora();
    this.peticiones = this.peticiones.filter((instante) => ahora - instante < VENTANA_LIMITE_MS);
    this.peticiones.push(ahora);
    if (this.peticiones.length <= LIMITE_PETICIONES_POR_MINUTO) return null;
    const espera = Math.ceil((VENTANA_LIMITE_MS - (ahora - this.peticiones[0])) / MS_POR_SEGUNDO);
    return errorApi(429, 'LIMITE_EXCEDIDO', 'Demasiadas peticiones.', { 'retry-after': String(espera) });
  }

  private errorForzado(config: MockConfig): MockResponse | null {
    switch (config.errorForzado) {
      case 'ERROR_500':
        return errorApi(500, 'ERROR_INTERNO', 'Error interno del servidor.');
      case 'LIMITE_429':
        return errorApi(429, 'LIMITE_EXCEDIDO', 'Demasiadas peticiones.', { 'retry-after': String(REINTENTO_FORZADO_SEG) });
      case 'SESION_401':
        return errorApi(401, 'SESION_VENCIDA', 'La sesión venció.');
      case 'ERROR_RED':
        return respuesta(0);
      default:
        return null;
    }
  }

  private verificarSesion(config: MockConfig): MockResponse | null {
    const inactividad = this.ahora() - this.ultimaActividad;
    return inactividad > config.ttlSesionSeg * MS_POR_SEGUNDO
      ? errorApi(401, 'SESION_VENCIDA', 'La sesión venció.')
      : null;
  }

  private verificarCsrf(req: MockRequest): MockResponse | null {
    const requiere = req.metodo === 'POST';
    return requiere && req.cabeceras['x-csrf-token'] !== this.tokenCsrf
      ? errorApi(403, 'CSRF_INVALIDO', 'Token CSRF inválido.')
      : null;
  }

  private enrutar(req: MockRequest): MockResponse {
    const ruta = req.ruta.slice(API_BASE.length);
    const cuenta = PATRON_MOVIMIENTOS.exec(ruta)?.[1];
    if (req.metodo === 'GET' && cuenta) {
      return cuenta === CUENTA_CONSULTA
        ? manejarMovimientos(req, this.movimientos())
        : errorApi(404, 'CUENTA_NO_ENCONTRADA', 'La cuenta no existe.');
    }
    if (req.metodo === 'POST' && ruta === '/transferencias') {
      return manejarTransferencia(req, this.transferencias, this.ahora());
    }
    if (req.metodo === 'POST' && ruta === '/sesion/renovar') {
      return respuesta(204);
    }
    return errorApi(404, 'RECURSO_NO_ENCONTRADO', 'El recurso no existe.');
  }
}
