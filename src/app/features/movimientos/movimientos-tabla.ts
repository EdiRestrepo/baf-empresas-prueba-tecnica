import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Movimiento } from '../../core/api/api.models';
import { FechaPipe } from '../../shared/fecha.pipe';
import { MontoPipe } from '../../shared/monto.pipe';

@Component({
  selector: 'app-movimientos-tabla',
  imports: [FechaPipe, MontoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tabla-scroll" role="region" aria-labelledby="titulo-tabla" tabindex="0">
      <table class="tabla">
        <caption id="titulo-tabla">Movimientos de la cuenta</caption>
        <thead>
          <tr>
            <th scope="col">Fecha transacción</th>
            <th scope="col">Fecha contable</th>
            <th scope="col">Descripción</th>
            <th scope="col">Referencia</th>
            <th scope="col">Tipo</th>
            <th scope="col" class="tabla__monto">Monto</th>
          </tr>
        </thead>
        <tbody>
          @for (movimiento of movimientos(); track movimiento.id) {
            <tr>
              <td>{{ movimiento.fechaTransaccion | fecha }}</td>
              <td>{{ movimiento.fechaContable | fecha }}</td>
              <td>{{ movimiento.descripcion }}</td>
              <td>{{ movimiento.referencia }}</td>
              <td>
                <span [class]="movimiento.naturaleza === 'D' ? 'etiqueta etiqueta--debito' : 'etiqueta etiqueta--credito'">
                  {{ movimiento.naturaleza === 'D' ? 'Débito' : 'Crédito' }}
                </span>
              </td>
              <td class="tabla__monto">{{ movimiento.monto | monto: movimiento.moneda }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class MovimientosTabla {
  readonly movimientos = input.required<Movimiento[]>();
}
