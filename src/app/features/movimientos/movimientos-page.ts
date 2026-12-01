import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { BehaviorSubject, Observable, catchError, map, of, startWith, switchMap } from 'rxjs';
import { RespuestaMovimientos } from '../../core/api/api.models';
import { describirError } from '../../core/api/errores';
import { CUENTA_CONSULTA, PERIODO_INICIAL, RANGO_MAX_DIAS } from '../../core/config/app.constants';
import { diasInclusive } from '../../core/format/fechas';
import { FiltroMovimientos, MovimientosService } from './movimientos.service';
import { MovimientosResumen } from './movimientos-resumen';
import { MovimientosTabla } from './movimientos-tabla';

export type VistaMovimientos =
  | { estado: 'cargando' }
  | { estado: 'vacio' }
  | { estado: 'error'; mensaje: string; reintentable: boolean }
  | { estado: 'ok'; datos: RespuestaMovimientos };

const CARGANDO: VistaMovimientos = { estado: 'cargando' };
const MENSAJE_RANGO_INVERTIDO = 'La fecha desde no puede ser posterior a la fecha hasta.';
const MENSAJE_RANGO_EXCEDIDO = `El rango no puede superar ${RANGO_MAX_DIAS} días.`;

function rangoFechasValido(grupo: AbstractControl): ValidationErrors | null {
  const { desde, hasta } = grupo.value as { desde: string; hasta: string };
  if (!desde || !hasta) return null;
  if (hasta < desde) return { rango: MENSAJE_RANGO_INVERTIDO };
  return diasInclusive(desde, hasta) > RANGO_MAX_DIAS ? { rango: MENSAJE_RANGO_EXCEDIDO } : null;
}

function aVista(datos: RespuestaMovimientos): VistaMovimientos {
  return datos.movimientos.length === 0 ? { estado: 'vacio' } : { estado: 'ok', datos };
}

@Component({
  selector: 'app-movimientos-page',
  imports: [ReactiveFormsModule, MovimientosResumen, MovimientosTabla],
  templateUrl: './movimientos-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MovimientosPage {
  private readonly servicio = inject(MovimientosService);
  private readonly filtro$ = new BehaviorSubject<FiltroMovimientos>({ ...PERIODO_INICIAL });

  protected readonly cuenta = CUENTA_CONSULTA;
  protected readonly form = new FormGroup(
    {
      desde: new FormControl<string>(PERIODO_INICIAL.desde, { nonNullable: true, validators: Validators.required }),
      hasta: new FormControl<string>(PERIODO_INICIAL.hasta, { nonNullable: true, validators: Validators.required }),
    },
    { validators: rangoFechasValido },
  );

  // switchMap cancela la consulta anterior si llega un filtro nuevo.
  protected readonly vista = toSignal(this.filtro$.pipe(switchMap((filtro) => this.cargar(filtro))), {
    initialValue: CARGANDO,
  });

  protected readonly estado = computed(() => this.vista().estado);
  protected readonly datos = computed(() => {
    const vista = this.vista();
    return vista.estado === 'ok' ? vista.datos : null;
  });
  protected readonly error = computed(() => {
    const vista = this.vista();
    return vista.estado === 'error' ? vista : null;
  });

  protected buscar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.filtro$.next(this.form.getRawValue());
  }

  protected reintentar(): void {
    this.filtro$.next({ ...this.filtro$.value });
  }

  protected mensajesDeFormulario(): string[] {
    const { desde, hasta } = this.form.controls;
    const mensajes: string[] = [];
    if (desde.errors?.['required']) mensajes.push('Ingrese la fecha desde.');
    if (hasta.errors?.['required']) mensajes.push('Ingrese la fecha hasta.');
    if (this.form.errors?.['rango']) mensajes.push(this.form.errors['rango'] as string);
    return mensajes;
  }

  private cargar(filtro: FiltroMovimientos): Observable<VistaMovimientos> {
    return this.servicio.consultar(filtro).pipe(
      map(aVista),
      catchError((error: unknown) => of<VistaMovimientos>({ estado: 'error', ...describirError(error) })),
      startWith(CARGANDO),
    );
  }
}
