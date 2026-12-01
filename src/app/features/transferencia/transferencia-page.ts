import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CUENTA_ORIGEN, LONGITUD_NOMBRE_MAX, LONGITUD_NOMBRE_MIN, MONEDA_TRANSFERENCIA } from '../../core/config/app.constants';
import { enmascararCuenta } from '../../core/format/enmascarar';
import { Campo } from '../../shared/campo';
import { MontoPipe } from '../../shared/monto.pipe';
import { NoPegar } from '../../shared/no-pegar';
import { MENSAJES_VALIDACION } from './transferencia.mensajes';
import { interpretarFallo } from './transferencia.errores';
import { Comprobante, SolicitudTransferencia, TIPOS_DOCUMENTO, TipoDocumento, TransferenciaCreada } from './transferencia.models';
import { TransferenciaResumen } from './transferencia-resumen';
import { TransferenciaService } from './transferencia.service';
import {
  coincideCon, conceptoValido, cuentaValida, documentoValido, montoValido, nombreValido,
  normalizarOtp, obligatorio, otpValido, parsearMontoCop,
} from './transferencia.validators';

type Paso = 'edicion' | 'resumen' | 'enviando' | 'incierto' | 'exito';
type Campos = 'cuentaDestino' | 'cuentaDestinoConfirmacion' | 'tipoDocumento' | 'numeroDocumento' | 'nombre' | 'monto' | 'concepto' | 'otp';

/** Una operación = un cuerpo + una clave. Reintentar reutiliza ambos para que el banco no la duplique. */
interface Intento {
  clave: string;
  solicitud: SolicitudTransferencia;
}

const texto = (...validadores: ValidatorFn[]) => new FormControl('', { nonNullable: true, validators: [obligatorio, ...validadores] });

@Component({
  selector: 'app-transferencia-page',
  imports: [ReactiveFormsModule, RouterLink, Campo, NoPegar, MontoPipe, TransferenciaResumen],
  templateUrl: './transferencia-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TransferenciaPage {
  private readonly servicio = inject(TransferenciaService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');
  private readonly alerta = viewChild<ElementRef<HTMLElement>>('alerta');
  private intento: Intento | null = null;

  protected readonly tiposDocumento = TIPOS_DOCUMENTO;
  protected readonly form = new FormGroup({
    cuentaDestino: texto(cuentaValida),
    cuentaDestinoConfirmacion: texto(coincideCon('cuentaDestino')),
    tipoDocumento: texto(),
    numeroDocumento: texto(documentoValido),
    nombre: texto(nombreValido, Validators.minLength(LONGITUD_NOMBRE_MIN), Validators.maxLength(LONGITUD_NOMBRE_MAX)),
    monto: texto(montoValido),
    concepto: texto(conceptoValido),
    otp: texto(otpValido),
  });

  protected readonly paso = signal<Paso>('edicion');
  protected readonly aviso = signal<string | null>(null);
  protected readonly camposPorCorregir = signal(0);
  protected readonly solicitud = signal<SolicitudTransferencia | null>(null);
  protected readonly mensajeIncierto = signal('');
  protected readonly comprobante = signal<Comprobante | null>(null);

  constructor() {
    const { cuentaDestino, cuentaDestinoConfirmacion, tipoDocumento, numeroDocumento } = this.form.controls;
    cuentaDestino.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => cuentaDestinoConfirmacion.updateValueAndValidity());
    tipoDocumento.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => numeroDocumento.updateValueAndValidity());
  }

  protected mensaje(nombre: Campos): string | null {
    const control = this.form.controls[nombre];
    if (!control.touched || !control.errors) return null;
    return MENSAJES_VALIDACION[Object.keys(control.errors)[0]] ?? null;
  }

  protected revisar(): void {
    if (this.form.invalid) {
      this.mostrarErrores();
      return;
    }
    this.aviso.set(null);
    this.camposPorCorregir.set(0);
    this.solicitud.set(this.armarSolicitud());
    this.irAPaso('resumen');
  }

  protected volverAEditar(): void {
    this.irAPaso('edicion');
  }

  protected confirmar(): void {
    const solicitud = this.solicitud();
    // Solo se confirma desde el resumen: un segundo clic o Enter durante el envío se ignora.
    if (this.paso() !== 'resumen' || !solicitud) return;
    this.intento = { clave: crypto.randomUUID(), solicitud };
    this.enviar(this.intento);
  }

  protected reintentar(): void {
    if (this.paso() !== 'incierto' || !this.intento) return;
    this.enviar(this.intento);
  }

  protected nuevaTransferencia(): void {
    this.comprobante.set(null);
    this.irAPaso('edicion');
  }

  protected fechaHora(iso: string): string {
    return new Date(iso).toLocaleString('es-CO', { timeZone: 'America/Bogota' });
  }

  private enviar({ clave, solicitud }: Intento): void {
    this.irAPaso('enviando');
    this.servicio
      .enviar(solicitud, clave)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (creada) => this.alExito(solicitud, creada),
        error: (error: unknown) => this.alFallo(error),
      });
  }

  private alExito(solicitud: SolicitudTransferencia, creada: TransferenciaCreada): void {
    this.comprobante.set({
      ...creada,
      monto: solicitud.monto,
      destinoEnmascarado: enmascararCuenta(solicitud.cuentaDestino),
    });
    this.intento = null;
    this.solicitud.set(null);
    this.form.reset();
    this.irAPaso('exito');
  }

  private alFallo(error: unknown): void {
    const fallo = interpretarFallo(error);
    if (fallo.tipo === 'reintentable') {
      this.mensajeIncierto.set(fallo.mensaje);
      this.irAPaso('incierto');
      return;
    }
    this.intento = null;
    this.aviso.set(fallo.mensaje);
    if (fallo.limpiarOtp) this.form.controls.otp.reset('');
    this.irAPaso('edicion');
  }

  private armarSolicitud(): SolicitudTransferencia {
    const v = this.form.getRawValue();
    return {
      cuentaOrigen: CUENTA_ORIGEN,
      cuentaDestino: v.cuentaDestino,
      tipoDocumentoBeneficiario: v.tipoDocumento as TipoDocumento,
      numeroDocumentoBeneficiario: v.numeroDocumento,
      nombreBeneficiario: v.nombre.trim(),
      monto: parsearMontoCop(v.monto) ?? '',
      moneda: MONEDA_TRANSFERENCIA,
      concepto: v.concepto.trim(),
      otp: normalizarOtp(v.otp),
    };
  }

  private mostrarErrores(): void {
    this.form.markAllAsTouched();
    this.camposPorCorregir.set(Object.values(this.form.controls).filter((c) => c.invalid).length);
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), { injector: this.injector });
  }

  private irAPaso(paso: Paso): void {
    this.paso.set(paso);
    afterNextRender(() => (this.alerta() ?? this.titulo())?.nativeElement.focus(), { injector: this.injector });
  }
}
