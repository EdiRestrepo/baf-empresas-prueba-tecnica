import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';

import { routes } from './app.routes';
import { credencialesInterceptor, sesionInterceptor } from './core/http/seguridad.interceptors';
import { MOCK_API, mockApiInterceptor } from './mock-api/mock-api.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    // El interceptor de la API simulada va al final: es el "servidor".
    provideHttpClient(withInterceptors([credencialesInterceptor, sesionInterceptor, mockApiInterceptor])),
    // La API real emite la cookie csrf al abrir la sesión; la simulada lo hace al arrancar.
    provideAppInitializer(() => void inject(MOCK_API)),
  ],
};
