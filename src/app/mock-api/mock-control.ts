import { Injectable, signal } from '@angular/core';
import { ErrorForzado, MockConfig } from './mock-api.types';
import { SESION_TTL_SEGUNDOS } from './mock-api';

/** Controles de simulación (demoras y errores forzados) que opera el panel de desarrollo. */
@Injectable({ providedIn: 'root' })
export class MockControl {
  readonly demoraMs = signal(0);
  readonly errorForzado = signal<ErrorForzado>('NINGUNO');
  readonly ttlSesionSeg = signal(SESION_TTL_SEGUNDOS);

  config(): MockConfig {
    return {
      demoraMs: this.demoraMs(),
      errorForzado: this.errorForzado(),
      ttlSesionSeg: this.ttlSesionSeg(),
    };
  }
}
