import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { debounceTime, distinctUntilChanged, filter, map } from 'rxjs';
import {
  CUENTA_CONSULTA, DEBOUNCE_BUSQUEDA_MS, PERIODO_INICIAL, RANGO_MAX_DIAS, TEXTO_BUSQUEDA_MIN,
} from '../../core/config/app.constants';
import { diasInclusive } from '../../core/format/fechas';
import { FiltroMovimientos } from './movimientos.service';
import { MovimientosStore } from './movimientos.store';
import { MovimientosResumen } from './movimientos-resumen';
import { MovimientosTabla } from './movimientos-tabla';

const MENSAJE_RANGO_INVERTIDO = 'La fecha desde no puede ser posterior a la fecha hasta.';
const MENSAJE_RANGO_EXCEDIDO = `El rango no puede superar ${RANGO_MAX_DIAS} días.`;

function rangoFechasValido(grupo: AbstractControl): ValidationErrors | null {
  const { desde, hasta } = grupo.value as { desde: string; hasta: string };
  if (!desde || !hasta) return null;
  if (hasta < desde) return { rango: MENSAJE_RANGO_INVERTIDO };
  return diasInclusive(desde, hasta) > RANGO_MAX_DIAS ? { rango: MENSAJE_RANGO_EXCEDIDO } : null;
}

/** Un texto de 1 o 2 caracteres no se consulta (el contrato exige mínimo 3); vacío limpia el filtro. */
const esBusquedaConsultable = (texto: string): boolean => texto.length === 0 || texto.length >= TEXTO_BUSQUEDA_MIN;

@Component({
  selector: 'app-movimientos-page',
  imports: [ReactiveFormsModule, MovimientosResumen, MovimientosTabla],
  templateUrl: './movimientos-page.html',
  providers: [MovimientosStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MovimientosPage {
  protected readonly store = inject(MovimientosStore);
  protected readonly cuenta = CUENTA_CONSULTA;
  protected readonly esqueleto = [1, 2, 3, 4, 5];
  protected readonly textoMinimo = TEXTO_BUSQUEDA_MIN;
  protected readonly texto = new FormControl('', { nonNullable: true });
  protected readonly form = new FormGroup(
    {
      desde: new FormControl<string>(PERIODO_INICIAL.desde, { nonNullable: true, validators: Validators.required }),
      hasta: new FormControl<string>(PERIODO_INICIAL.hasta, { nonNullable: true, validators: Validators.required }),
    },
    { validators: rangoFechasValido },
  );

  constructor() {
    this.store.consultar(this.filtroActual());
    // La búsqueda filtra mientras se escribe: debounce evita una petición por tecla y el store cancela la anterior.
    this.texto.valueChanges
      .pipe(
        debounceTime(DEBOUNCE_BUSQUEDA_MS),
        map((texto) => texto.trim()),
        filter(esBusquedaConsultable),
        distinctUntilChanged(),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.buscar());
  }

  protected buscar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.store.consultar(this.filtroActual());
  }

  protected mensajesDeFormulario(): string[] {
    const { desde, hasta } = this.form.controls;
    const mensajes: string[] = [];
    if (desde.errors?.['required']) mensajes.push('Ingrese la fecha desde.');
    if (hasta.errors?.['required']) mensajes.push('Ingrese la fecha hasta.');
    if (this.form.errors?.['rango']) mensajes.push(this.form.errors['rango'] as string);
    return mensajes;
  }

  private filtroActual(): FiltroMovimientos {
    const filtro: FiltroMovimientos = this.form.getRawValue();
    const texto = this.texto.value.trim();
    return texto.length >= TEXTO_BUSQUEDA_MIN ? { ...filtro, texto } : filtro;
  }
}
