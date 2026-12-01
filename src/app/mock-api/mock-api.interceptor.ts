import { HttpErrorResponse, HttpEvent, HttpHeaders, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { InjectionToken, inject } from '@angular/core';
import { Observable, mergeMap, of, throwError, timer } from 'rxjs';
import { API_BASE } from '../core/config/app.constants';
import { MockApi } from './mock-api';
import { MockRequest, MockResponse } from './mock-api.types';
import { MockControl } from './mock-control';

const ESTADO_SIN_CONEXION = 0;
const ESTADO_MINIMO_ERROR = 400;

export const MOCK_API = new InjectionToken<MockApi>('MOCK_API', {
  providedIn: 'root',
  factory: () => {
    const api = new MockApi();
    // La API real emite la cookie legible `csrf`; el cliente la copia en X-CSRF-Token.
    document.cookie = `csrf=${api.tokenCsrf}; path=/; SameSite=Strict`;
    return api;
  },
});

function aPeticionMock(req: HttpRequest<unknown>): MockRequest {
  const cabeceras: Record<string, string> = {};
  req.headers.keys().forEach((nombre) => (cabeceras[nombre.toLowerCase()] = req.headers.get(nombre) ?? ''));
  const parametros: Record<string, string> = {};
  req.params.keys().forEach((nombre) => (parametros[nombre] = req.params.get(nombre) ?? ''));
  return { metodo: req.method, ruta: req.url, parametros, cabeceras, cuerpo: req.body };
}

function aEventoHttp(url: string, res: MockResponse): Observable<HttpEvent<unknown>> {
  const headers = new HttpHeaders(res.cabeceras);
  if (res.estado === ESTADO_SIN_CONEXION) {
    return throwError(() => new HttpErrorResponse({ status: 0, url, error: new ProgressEvent('error') }));
  }
  if (res.estado >= ESTADO_MINIMO_ERROR) {
    return throwError(() => new HttpErrorResponse({ status: res.estado, url, headers, error: res.cuerpo }));
  }
  return of(new HttpResponse({ status: res.estado, url, headers, body: res.cuerpo }));
}

/** Atiende /api/v1 en memoria. Como corre dentro del flujo RxJS, cancelar la suscripción cancela la "petición". */
export const mockApiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_BASE)) {
    return next(req);
  }
  const api = inject(MOCK_API);
  const control = inject(MockControl);
  const peticion = aPeticionMock(req);
  return timer(control.demoraMs()).pipe(
    mergeMap(() => aEventoHttp(req.url, api.procesar(peticion, control.config()))),
  );
};
