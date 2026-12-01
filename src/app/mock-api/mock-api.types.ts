export interface MockRequest {
  metodo: string;
  ruta: string;
  parametros: Record<string, string>;
  cabeceras: Record<string, string>;
  cuerpo: unknown;
}

export interface MockResponse {
  estado: number;
  cuerpo: unknown;
  cabeceras: Record<string, string>;
}

export type ErrorForzado =
  | 'NINGUNO'
  | 'ERROR_500'
  | 'TIMEOUT_504'
  | 'LIMITE_429'
  | 'SESION_401'
  | 'ERROR_RED';

export interface MockConfig {
  demoraMs: number;
  errorForzado: ErrorForzado;
  ttlSesionSeg: number;
}

export function respuesta(estado: number, cuerpo: unknown = null, cabeceras: Record<string, string> = {}): MockResponse {
  return { estado, cuerpo, cabeceras };
}

export function errorApi(estado: number, codigo: string, mensaje: string, cabeceras: Record<string, string> = {}): MockResponse {
  return respuesta(estado, { codigo, mensaje }, cabeceras);
}
