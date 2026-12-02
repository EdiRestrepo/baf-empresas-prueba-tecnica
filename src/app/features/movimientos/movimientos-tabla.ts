import {
  ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, effect, input, output, signal, untracked, viewChild,
} from '@angular/core';
import { Movimiento } from '../../core/api/api.models';
import { ALTURA_FILA_PX, ALTURA_VISTA_DEFECTO_PX, FILAS_COLCHON, UMBRAL_CARGA_FILAS } from '../../core/config/app.constants';
import { calcularVentana, ventanasIguales } from '../../core/format/ventana';
import { FechaPipe } from '../../shared/fecha.pipe';
import { MontoPipe } from '../../shared/monto.pipe';

/**
 * Tabla con ventana virtual: solo se dibujan las filas visibles (~20 de 50.000), así el DOM y el
 * costo de cada scroll no dependen del volumen. aria-rowcount/aria-rowindex mantienen la semántica completa.
 */
@Component({
  selector: 'app-movimientos-tabla',
  imports: [FechaPipe, MontoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #contenedor class="tabla-scroll" role="region" aria-labelledby="titulo-tabla" tabindex="0" (scroll)="alDesplazar()">
      <table class="tabla" [attr.aria-rowcount]="filasTotales() + 1">
        <caption id="titulo-tabla">Movimientos de la cuenta</caption>
        <thead>
          <tr aria-rowindex="1">
            <th scope="col">Fecha transacción</th>
            <th scope="col">Fecha contable</th>
            <th scope="col">Descripción</th>
            <th scope="col">Referencia</th>
            <th scope="col">Tipo</th>
            <th scope="col" class="tabla__monto">Monto</th>
          </tr>
        </thead>
        <tbody>
          @if (ventana().rellenoArriba > 0) {
            <tr aria-hidden="true" class="tabla__relleno" [style.height.px]="ventana().rellenoArriba"><td colspan="6"></td></tr>
          }
          @for (movimiento of visibles(); track movimiento.id; let i = $index) {
            <tr data-fila [attr.aria-rowindex]="ventana().inicio + i + 2">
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
          @if (ventana().rellenoAbajo > 0) {
            <tr aria-hidden="true" class="tabla__relleno" [style.height.px]="ventana().rellenoAbajo"><td colspan="6"></td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class MovimientosTabla {
  readonly movimientos = input.required<Movimiento[]>();
  /** Cantidad total del filtro (según el resumen), solo para la semántica de accesibilidad. */
  readonly total = input(0);
  readonly cercaDelFinal = output<void>();

  private readonly contenedor = viewChild.required<ElementRef<HTMLElement>>('contenedor');
  private readonly scrollTop = signal(0);
  private readonly alturaVista = signal(ALTURA_VISTA_DEFECTO_PX);
  private readonly alturaFila = signal(ALTURA_FILA_PX);

  protected readonly filasTotales = computed(() => Math.max(this.total(), this.movimientos().length));
  // `equal` evita redibujar mientras el scroll no cruce una frontera de fila.
  protected readonly ventana = computed(
    () =>
      calcularVentana({
        scrollTop: this.scrollTop(),
        alturaVista: this.alturaVista(),
        alturaFila: this.alturaFila(),
        total: this.movimientos().length,
        colchon: FILAS_COLCHON,
      }),
    { equal: ventanasIguales },
  );
  protected readonly visibles = computed(() => this.movimientos().slice(this.ventana().inicio, this.ventana().fin));

  constructor() {
    afterNextRender(() => this.medir());
    effect(() => {
      const cercaDelFinal = this.ventana().fin >= this.movimientos().length - UMBRAL_CARGA_FILAS;
      if (cercaDelFinal) untracked(() => this.cercaDelFinal.emit());
    });
  }

  protected alDesplazar(): void {
    this.medir();
  }

  /** Lee scroll, alto visible y alto real de fila (puede crecer con el tamaño de texto del usuario). */
  private medir(): void {
    const el = this.contenedor().nativeElement;
    this.scrollTop.set(el.scrollTop);
    if (el.clientHeight > 0) this.alturaVista.set(el.clientHeight);
    const alturaReal = el.querySelector('tr[data-fila]')?.getBoundingClientRect().height ?? 0;
    if (alturaReal > 0) this.alturaFila.set(alturaReal);
  }
}
