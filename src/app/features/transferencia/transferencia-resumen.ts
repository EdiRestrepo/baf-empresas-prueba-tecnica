import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MontoPipe } from '../../shared/monto.pipe';
import { SolicitudTransferencia } from './transferencia.models';

@Component({
  selector: 'app-transferencia-resumen',
  imports: [MontoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dl class="resumen-lista">
      <div><dt>Cuenta de origen</dt><dd>{{ solicitud().cuentaOrigen }}</dd></div>
      <div><dt>Cuenta destino</dt><dd>{{ solicitud().cuentaDestino }}</dd></div>
      <div><dt>Beneficiario</dt><dd>{{ solicitud().nombreBeneficiario }}</dd></div>
      <div>
        <dt>Documento</dt>
        <dd>{{ solicitud().tipoDocumentoBeneficiario }} {{ solicitud().numeroDocumentoBeneficiario }}</dd>
      </div>
      <div><dt>Monto</dt><dd class="resumen-lista__monto">{{ solicitud().monto | monto: solicitud().moneda }}</dd></div>
      <div><dt>Concepto</dt><dd>{{ solicitud().concepto }}</dd></div>
    </dl>
    <p class="aviso">Verifique los datos: una vez confirmada, la transferencia no se puede deshacer.</p>
    <div class="acciones">
      <button type="button" class="boton boton--secundario" (click)="volver.emit()">Volver a editar</button>
      <button type="button" class="boton" (click)="confirmar.emit()">Confirmar transferencia</button>
    </div>
  `,
})
export class TransferenciaResumen {
  readonly solicitud = input.required<SolicitudTransferencia>();
  readonly confirmar = output<void>();
  readonly volver = output<void>();
}
