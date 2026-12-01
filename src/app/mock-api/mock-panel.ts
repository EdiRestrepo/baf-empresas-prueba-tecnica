import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ErrorForzado } from './mock-api.types';
import { MockControl } from './mock-control';

const OPCIONES_ERROR: { valor: ErrorForzado; etiqueta: string }[] = [
  { valor: 'NINGUNO', etiqueta: 'Sin error' },
  { valor: 'ERROR_500', etiqueta: '500 – Error interno' },
  { valor: 'TIMEOUT_504', etiqueta: '504 – Timeout del gateway' },
  { valor: 'LIMITE_429', etiqueta: '429 – Límite de peticiones' },
  { valor: 'SESION_401', etiqueta: '401 – Sesión vencida' },
  { valor: 'ERROR_RED', etiqueta: 'Error de red' },
];

@Component({
  selector: 'app-mock-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <details class="mock-panel">
      <summary>Panel de simulación de la API</summary>
      <div class="mock-panel__campos">
        <label for="mock-error">Error forzado</label>
        <select id="mock-error" [value]="control.errorForzado()" (change)="cambiarError($event)">
          @for (opcion of opciones; track opcion.valor) {
            <option [value]="opcion.valor">{{ opcion.etiqueta }}</option>
          }
        </select>
        <label for="mock-demora">Demora (ms)</label>
        <input id="mock-demora" type="number" min="0" step="100" [value]="control.demoraMs()" (input)="cambiarDemora($event)" />
        <label for="mock-ttl">Vigencia de sesión (s)</label>
        <input id="mock-ttl" type="number" min="5" step="5" [value]="control.ttlSesionSeg()" (input)="cambiarTtl($event)" />
      </div>
    </details>
  `,
})
export class MockPanel {
  protected readonly control = inject(MockControl);
  protected readonly opciones = OPCIONES_ERROR;

  protected cambiarError(evento: Event): void {
    this.control.errorForzado.set((evento.target as HTMLSelectElement).value as ErrorForzado);
  }

  protected cambiarDemora(evento: Event): void {
    this.control.demoraMs.set(Number((evento.target as HTMLInputElement).value) || 0);
  }

  protected cambiarTtl(evento: Event): void {
    this.control.ttlSesionSeg.set(Number((evento.target as HTMLInputElement).value) || 0);
  }
}
