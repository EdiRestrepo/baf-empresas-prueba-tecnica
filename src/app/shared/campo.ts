import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Envuelve un control de formulario: etiqueta visible, ayuda y error asociados por id.
 * El control proyectado debe usar id="{campo}" y aria-describedby="{campo}-ayuda {campo}-error".
 */
@Component({
  selector: 'app-campo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="campo">
      <label [for]="campo()">{{ etiqueta() }}</label>
      @if (ayuda()) {
        <p class="campo__ayuda" [id]="campo() + '-ayuda'">{{ ayuda() }}</p>
      }
      <ng-content />
      <p class="campo__error" [id]="campo() + '-error'">
        @if (error()) {
          <strong>Error:</strong> {{ error() }}
        }
      </p>
    </div>
  `,
})
export class Campo {
  readonly campo = input.required<string>();
  readonly etiqueta = input.required<string>();
  readonly ayuda = input<string>('');
  readonly error = input<string | null>(null);
}
