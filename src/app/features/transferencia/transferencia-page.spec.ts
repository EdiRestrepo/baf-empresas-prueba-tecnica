import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER, Subject, of, throwError } from 'rxjs';
import { verificarAccesibilidad } from '../../../testing/axe';
import { TransferenciaPage } from './transferencia-page';
import { TransferenciaCreada } from './transferencia.models';
import { TransferenciaService } from './transferencia.service';

const CREADA: TransferenciaCreada = { idTransferencia: 'TRF-20261201-000812', estado: 'APLICADA', fechaHora: '2026-12-01T22:00:00.000Z' };
const DATOS = {
  cuentaDestino: '77810023154', cuentaDestinoConfirmacion: '77810023154', tipoDocumento: 'NIT', numeroDocumento: '900123456',
  nombre: 'Empaques del Eje S.A.S.', monto: '12.500.000', concepto: 'Factura FE-2290', otp: '482913',
};
const error504 = () => throwError(() => new HttpErrorResponse({ status: 504 }));
const error422 = (codigo: string) => throwError(() => new HttpErrorResponse({ status: 422, error: { codigo, mensaje: 'x' } }));

describe('TransferenciaPage', () => {
  let enviar: ReturnType<typeof vi.fn>;
  let fixture: ComponentFixture<TransferenciaPage>;
  const raiz = () => fixture.nativeElement as HTMLElement;
  const texto = () => raiz().textContent ?? '';
  const boton = (nombre: RegExp) => [...raiz().querySelectorAll('button, a.boton')].find((b) => nombre.test(b.textContent ?? '')) as HTMLElement;

  async function estabilizar(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function escribir(id: string, valor: string): void {
    const control = raiz().querySelector(`#${id}`) as HTMLInputElement | HTMLSelectElement;
    control.value = valor;
    control.dispatchEvent(new Event(control instanceof HTMLSelectElement ? 'change' : 'input'));
    control.dispatchEvent(new Event('blur'));
  }

  async function llenar(cambios: Partial<typeof DATOS> = {}): Promise<void> {
    Object.entries({ ...DATOS, ...cambios }).forEach(([id, valor]) => escribir(id, valor));
    await estabilizar();
  }

  async function revisar(): Promise<void> {
    boton(/Revisar transferencia/).click();
    await estabilizar();
  }

  async function confirmar(): Promise<void> {
    boton(/Confirmar transferencia/).click();
    await estabilizar();
  }

  beforeEach(async () => {
    enviar = vi.fn().mockReturnValue(of(CREADA));
    await TestBed.configureTestingModule({
      imports: [TransferenciaPage],
      providers: [provideRouter([]), { provide: TransferenciaService, useValue: { enviar } }],
    }).compileComponents();
    fixture = TestBed.createComponent(TransferenciaPage);
    await estabilizar();
  });

  describe('validación', () => {
    it('should_show_errors_focus_first_invalid_field_and_not_advance_when_form_is_empty', async () => {
      await revisar();
      expect(texto()).toContain('Corrija 8 campo(s)');
      expect(raiz().querySelector('#cuentaDestino-error')?.textContent).toContain('obligatorio');
      expect(raiz().querySelector('#cuentaDestino')?.getAttribute('aria-invalid')).toBe('true');
      expect(document.activeElement?.id).toBe('cuentaDestino');
      expect(texto()).not.toContain('Revise y confirme');
    });

    it('should_flag_confirmation_account_that_does_not_match', async () => {
      await llenar({ cuentaDestinoConfirmacion: '77810023155' });
      expect(raiz().querySelector('#cuentaDestinoConfirmacion-error')?.textContent).toContain('no coinciden');
    });

    it('should_not_allow_pasting_into_account_confirmation_but_allow_it_in_otp', async () => {
      const pegar = (id: string) => {
        const evento = new Event('paste', { cancelable: true });
        raiz().querySelector(`#${id}`)!.dispatchEvent(evento);
        return evento.defaultPrevented;
      };
      expect(pegar('cuentaDestinoConfirmacion')).toBe(true);
      expect(pegar('otp')).toBe(false);
    });

    it('should_block_amounts_above_the_50_million_limit', async () => {
      await llenar({ monto: '50.000.000,01' });
      expect(raiz().querySelector('#monto-error')?.textContent).toContain('límite transaccional');
      await revisar();
      expect(texto()).not.toContain('Revise y confirme');
    });

    it('should_reject_concept_longer_than_80_characters', async () => {
      await llenar({ concepto: 'x'.repeat(81) });
      expect(raiz().querySelector('#concepto-error')?.textContent).toContain('80 caracteres');
    });
  });

  describe('flujo de envío', () => {
    it('should_show_summary_then_send_once_and_show_receipt_with_masked_destination', async () => {
      await llenar();
      await revisar();
      expect(texto()).toContain('Revise y confirme');
      expect(texto()).toContain('12.500.000,00 COP');
      expect(enviar).not.toHaveBeenCalled();

      await confirmar();
      const [solicitud, clave] = enviar.mock.calls[0];
      expect(solicitud).toMatchObject({ monto: '12500000.00', moneda: 'COP', cuentaDestino: '77810023154', otp: '482913' });
      expect(clave).toMatch(/^[0-9a-f-]{36}$/);
      expect(texto()).toContain('TRF-20261201-000812');
      expect(texto()).toContain('XXXXXXX3154');
      expect(texto()).not.toContain('77810023154');
    });

    it('should_ignore_a_second_confirmation_while_the_request_is_in_flight', async () => {
      enviar.mockReturnValue(new Subject());
      await llenar();
      await revisar();
      const confirmarBtn = boton(/Confirmar transferencia/);
      confirmarBtn.click();
      confirmarBtn.click();
      await estabilizar();
      expect(enviar).toHaveBeenCalledTimes(1);
      expect(raiz().querySelector('[role=status]')?.textContent).toContain('Estamos procesando');
    });

    it('should_retry_the_same_operation_with_the_same_idempotency_key_after_a_504 (INC-4471)', async () => {
      enviar.mockReturnValueOnce(error504()).mockReturnValueOnce(of({ ...CREADA, idTransferencia: 'TRF-20261201-000812' }));
      await llenar();
      await revisar();
      await confirmar();
      expect(texto()).toContain('PUEDE haberse realizado');

      boton(/Reintentar envío/).click();
      await estabilizar();
      expect(enviar).toHaveBeenCalledTimes(2);
      expect(enviar.mock.calls[1][1]).toBe(enviar.mock.calls[0][1]);
      expect(enviar.mock.calls[1][0]).toBe(enviar.mock.calls[0][0]);
      expect(texto()).toContain('Transferencia realizada');
    });

    it('should_offer_no_way_to_edit_or_create_a_new_transfer_while_the_outcome_is_unknown', async () => {
      enviar.mockReturnValue(error504());
      await llenar();
      await revisar();
      await confirmar();
      expect(boton(/Volver a editar/)).toBeUndefined();
      expect(boton(/Nueva transferencia/)).toBeUndefined();
      expect(boton(/Verificar en Consulta de movimientos/).getAttribute('href')).toBe('/movimientos');
    });

    it('should_return_to_form_keep_data_clear_otp_and_use_a_new_key_after_a_definitive_rejection', async () => {
      enviar.mockReturnValueOnce(error422('OTP_INVALIDO')).mockReturnValueOnce(of(CREADA));
      await llenar();
      await revisar();
      await confirmar();
      expect(raiz().querySelector('[role=alert]')?.textContent).toContain('NO se realizó');
      expect((raiz().querySelector('#otp') as HTMLInputElement).value).toBe('');
      expect((raiz().querySelector('#nombre') as HTMLInputElement).value).toBe('Empaques del Eje S.A.S.');
      expect(document.activeElement?.getAttribute('role')).toBe('alert');

      escribir('otp', '111222');
      await estabilizar();
      await revisar();
      await confirmar();
      expect(enviar.mock.calls[1][1]).not.toBe(enviar.mock.calls[0][1]);
    });

    it('should_allow_going_back_to_edit_before_sending', async () => {
      enviar.mockReturnValue(NEVER);
      await llenar();
      await revisar();
      boton(/Volver a editar/).click();
      await estabilizar();
      expect((raiz().querySelector('#monto') as HTMLInputElement).value).toBe('12.500.000');
      expect(enviar).not.toHaveBeenCalled();
    });
  });

  describe('datos sensibles', () => {
    it('should_not_write_to_browser_storage_nor_to_the_console', async () => {
      const consola = (['log', 'info', 'warn', 'error', 'debug'] as const).map((metodo) => vi.spyOn(console, metodo).mockImplementation(() => undefined));
      await llenar();
      await revisar();
      await confirmar();
      expect(localStorage.length).toBe(0);
      expect(sessionStorage.length).toBe(0);
      consola.forEach((espia) => expect(espia).not.toHaveBeenCalled());
      consola.forEach((espia) => espia.mockRestore());
    });

    it('should_disable_autofill_and_spellcheck_on_sensitive_fields', async () => {
      ['cuentaDestino', 'numeroDocumento', 'monto', 'concepto'].forEach((id) => {
        const control = raiz().querySelector(`#${id}`)!;
        expect(control.getAttribute('autocomplete')).toBe('off');
        expect(control.getAttribute('spellcheck')).toBe('false');
      });
      expect(raiz().querySelector('#otp')?.getAttribute('autocomplete')).toBe('one-time-code');
    });
  });

  describe('accesibilidad (axe, WCAG 2.2 AA)', () => {
    it('should_have_no_violations_in_the_empty_form', async () => {
      await verificarAccesibilidad(raiz());
    });

    it('should_have_no_violations_with_validation_errors_shown', async () => {
      await revisar();
      await verificarAccesibilidad(raiz());
    });

    it('should_have_no_violations_in_summary_and_in_the_uncertain_state', async () => {
      enviar.mockReturnValue(error504());
      await llenar();
      await revisar();
      await verificarAccesibilidad(raiz());
      await confirmar();
      await verificarAccesibilidad(raiz());
    });
  });
});
