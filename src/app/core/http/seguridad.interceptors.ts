import { HttpErrorResponse, HttpHeaders, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { SesionService } from '../session/sesion.service';

const CABECERA_SESION = 'X-Sesion-Expira-En';
const CABECERA_CSRF = 'X-CSRF-Token';
const COOKIE_CSRF = 'csrf';

function leerCookie(nombre: string): string | null {
  const par = document.cookie.split('; ').find((cookie) => cookie.startsWith(`${nombre}=`));
  return par ? decodeURIComponent(par.slice(nombre.length + 1)) : null;
}

/** La sesión viaja en cookie: se envían credenciales y, en POST, el token CSRF de la cookie legible. */
export const credencialesInterceptor: HttpInterceptorFn = (req, next) => {
  const csrf = req.method === 'POST' ? leerCookie(COOKIE_CSRF) : null;
  const headers = csrf ? req.headers.set(CABECERA_CSRF, csrf) : req.headers;
  return next(req.clone({ withCredentials: true, headers }));
};

/** Toda respuesta, incluso los errores, informa cuánto falta para que la sesión venza. */
export const sesionInterceptor: HttpInterceptorFn = (req, next) => {
  const sesion = inject(SesionService);
  const registrar = (headers: HttpHeaders) => {
    const segundos = headers.get(CABECERA_SESION);
    if (segundos !== null) sesion.registrarExpiracion(Number(segundos));
  };
  return next(req).pipe(
    tap({
      next: (evento) => evento instanceof HttpResponse && registrar(evento.headers),
      error: (error: unknown) => error instanceof HttpErrorResponse && registrar(error.headers),
    }),
  );
};
