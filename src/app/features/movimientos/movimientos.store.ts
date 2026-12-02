import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { Movimiento, ResumenMoneda } from '../../core/api/api.models';
import { ErrorPresentable, describirError } from '../../core/api/errores';
import { LIMITE_PAGINA_MAXIMO } from '../../core/config/app.constants';
import { FiltroMovimientos, MovimientosService } from './movimientos.service';

export type EstadoLista = 'cargando' | 'vacio' | 'error' | 'ok';

/**
 * Estado de la consulta: primera página + páginas siguientes por cursor.
 * Una consulta nueva cancela la anterior (y su página pendiente), así que una respuesta vieja
 * nunca pisa a una nueva: siempre prevalece el último texto buscado.
 */
@Injectable()
export class MovimientosStore implements OnDestroy {
  private readonly servicio = inject(MovimientosService);
  private filtro: FiltroMovimientos = { desde: '', hasta: '' };
  private cursor: string | null = null;
  private primeraPagina: Subscription | null = null;
  private paginaSiguiente: Subscription | null = null;

  readonly estado = signal<EstadoLista>('cargando');
  readonly movimientos = signal<Movimiento[]>([]);
  readonly resumen = signal<ResumenMoneda[]>([]);
  readonly error = signal<ErrorPresentable | null>(null);
  readonly cargandoMas = signal(false);
  readonly errorMas = signal<string | null>(null);
  readonly total = computed(() => this.resumen().reduce((suma, item) => suma + item.cantidad, 0));

  consultar(filtro: FiltroMovimientos): void {
    this.cancelar();
    this.filtro = filtro;
    this.cursor = null;
    this.movimientos.set([]);
    this.errorMas.set(null);
    this.cargandoMas.set(false);
    this.estado.set('cargando');
    this.primeraPagina = this.servicio.consultar(filtro).subscribe({
      next: (respuesta) => {
        this.cursor = respuesta.siguienteCursor;
        this.resumen.set(respuesta.resumen);
        this.movimientos.set(respuesta.movimientos);
        this.estado.set(respuesta.movimientos.length === 0 ? 'vacio' : 'ok');
      },
      error: (error: unknown) => {
        this.error.set(describirError(error));
        this.estado.set('error');
      },
    });
  }

  reintentar(): void {
    this.consultar(this.filtro);
  }

  cargarMas(): void {
    const puede = this.cursor && this.estado() === 'ok' && !this.cargandoMas() && !this.errorMas();
    if (!puede) return;
    this.cargandoMas.set(true);
    this.paginaSiguiente = this.servicio
      .consultar({ ...this.filtro, cursor: this.cursor!, limite: LIMITE_PAGINA_MAXIMO })
      .subscribe({
        next: (respuesta) => {
          this.cursor = respuesta.siguienteCursor;
          this.movimientos.update((cargados) => cargados.concat(respuesta.movimientos));
          this.cargandoMas.set(false);
        },
        error: (error: unknown) => {
          this.errorMas.set(describirError(error).mensaje);
          this.cargandoMas.set(false);
        },
      });
  }

  reintentarMas(): void {
    this.errorMas.set(null);
    this.cargarMas();
  }

  ngOnDestroy(): void {
    this.cancelar();
  }

  private cancelar(): void {
    this.primeraPagina?.unsubscribe();
    this.paginaSiguiente?.unsubscribe();
  }
}
