import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ResumenMoneda } from '../../core/api/api.models';
import { MontoPipe } from '../../shared/monto.pipe';

@Component({
  selector: 'app-movimientos-resumen',
  imports: [MontoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="titulo-resumen" class="resumen">
      <h2 id="titulo-resumen">Resumen del periodo</h2>
      <p class="resumen__total"><strong>{{ totalMovimientos() }}</strong> movimientos en total</p>
      <div class="resumen__monedas">
        @for (item of resumen(); track item.moneda) {
          <dl class="resumen__moneda">
            <dt>Moneda</dt>
            <dd class="resumen__codigo">{{ item.moneda }}</dd>
            <dt>Movimientos</dt>
            <dd>{{ item.cantidad }}</dd>
            <dt>Total débitos</dt>
            <dd>{{ item.totalDebitos | monto: item.moneda }}</dd>
            <dt>Total créditos</dt>
            <dd>{{ item.totalCreditos | monto: item.moneda }}</dd>
          </dl>
        }
      </div>
    </section>
  `,
})
export class MovimientosResumen {
  readonly resumen = input.required<ResumenMoneda[]>();
  protected readonly totalMovimientos = computed(() =>
    this.resumen().reduce((suma, item) => suma + item.cantidad, 0).toLocaleString('es-CO'),
  );
}
