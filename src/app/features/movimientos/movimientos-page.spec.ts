import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NEVER, Subject, of, throwError } from 'rxjs';
import { RespuestaMovimientos } from '../../core/api/api.models';
import { MovimientosPage } from './movimientos-page';
import { MovimientosService } from './movimientos.service';

const RESPUESTA: RespuestaMovimientos = {
  movimientos: [
    {
      id: 'MOV-031204', fechaContable: '2026-10-19', fechaTransaccion: '2026-10-18', descripcion: 'Recaudo PSE',
      referencia: 'PSE-88213004', naturaleza: 'C', monto: '1850000.00', moneda: 'COP',
    },
    {
      id: 'MOV-031208', fechaContable: '2026-10-19', fechaTransaccion: '2026-10-19', descripcion: 'Pago proveedor exterior',
      referencia: 'SWF-20261019-0072', naturaleza: 'D', monto: '4300.00', moneda: 'USD',
    },
  ],
  siguienteCursor: null,
  resumen: [
    { moneda: 'COP', cantidad: 46000, totalDebitos: '1291500233400.00', totalCreditos: '553820110750.00' },
    { moneda: 'USD', cantidad: 4000, totalDebitos: '168230110.25', totalCreditos: '72110490.75' },
  ],
};

describe('MovimientosPage', () => {
  let consultar: ReturnType<typeof vi.fn>;
  let fixture: ComponentFixture<MovimientosPage>;

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const elemento = (selector: string) => (fixture.nativeElement as HTMLElement).querySelector(selector);

  async function crear(respuesta: unknown): Promise<void> {
    consultar = vi.fn().mockReturnValue(respuesta);
    await TestBed.configureTestingModule({
      imports: [MovimientosPage],
      providers: [{ provide: MovimientosService, useValue: { consultar } }],
    }).compileComponents();
    fixture = TestBed.createComponent(MovimientosPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('should_show_loading_state_while_request_is_pending', async () => {
    await crear(NEVER);
    expect(elemento('.esqueleto')).not.toBeNull();
    expect(elemento('[role=status]')?.textContent).toContain('Cargando movimientos');
    expect(elemento('table')).toBeNull();
  });

  it('should_show_totals_count_and_rows_when_request_succeeds', async () => {
    await crear(of(RESPUESTA));
    expect(consultar).toHaveBeenCalledWith({ desde: '2026-10-01', hasta: '2026-10-31' });
    expect(texto()).toContain('50.000');
    expect(texto()).toContain('1.291.500.233.400,00 COP');
    expect(texto()).toContain('72.110.490,75 USD');
    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(texto()).toContain('18/10/2026');
    expect(texto()).toContain('1.850.000,00 COP');
    expect(texto()).toContain('Crédito');
    expect(texto()).toContain('Débito');
  });

  it('should_show_empty_state_when_there_are_no_movements', async () => {
    await crear(of({ movimientos: [], siguienteCursor: null, resumen: [] }));
    expect(texto()).toContain('No hay movimientos para el filtro seleccionado');
    expect(elemento('table')).toBeNull();
  });

  describe('búsqueda por texto', () => {
    afterEach(() => vi.useRealTimers());

    const escribirTexto = (valor: string) => {
      const campo = elemento('#texto') as HTMLInputElement;
      campo.value = valor;
      campo.dispatchEvent(new Event('input'));
    };

    it('should_search_after_the_debounce_and_only_with_3_or_more_characters', async () => {
      await crear(of(RESPUESTA));
      vi.useFakeTimers();
      escribirTexto('gm');
      vi.advanceTimersByTime(1000);
      expect(consultar).toHaveBeenCalledTimes(1);

      escribirTexto('gmf');
      vi.advanceTimersByTime(299);
      expect(consultar).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(1);
      expect(consultar).toHaveBeenCalledTimes(2);
      expect(consultar).toHaveBeenLastCalledWith({ desde: '2026-10-01', hasta: '2026-10-31', texto: 'gmf' });
    });

    it('should_send_only_the_last_text_when_the_user_keeps_typing', async () => {
      await crear(of(RESPUESTA));
      vi.useFakeTimers();
      ['pse', 'pse-', 'pse-88'].forEach((valor) => {
        escribirTexto(valor);
        vi.advanceTimersByTime(100);
      });
      vi.advanceTimersByTime(300);
      expect(consultar).toHaveBeenCalledTimes(2);
      expect(consultar).toHaveBeenLastCalledWith({ desde: '2026-10-01', hasta: '2026-10-31', texto: 'pse-88' });
    });

    it('should_clear_the_filter_when_the_text_is_emptied', async () => {
      await crear(of(RESPUESTA));
      vi.useFakeTimers();
      escribirTexto('gmf');
      vi.advanceTimersByTime(300);
      escribirTexto('');
      vi.advanceTimersByTime(300);
      expect(consultar).toHaveBeenLastCalledWith({ desde: '2026-10-01', hasta: '2026-10-31' });
    });
  });

  it('should_show_error_with_retry_that_requests_again', async () => {
    await crear(throwError(() => new HttpErrorResponse({ status: 500 })));
    expect(elemento('[role=alert].estado--error')?.textContent).toContain('El servicio no pudo atender la consulta');
    consultar.mockReturnValue(of(RESPUESTA));
    (elemento('.estado--error button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(consultar).toHaveBeenCalledTimes(2);
    expect(elemento('table')).not.toBeNull();
  });

  it('should_not_offer_retry_when_session_expired', async () => {
    await crear(throwError(() => new HttpErrorResponse({ status: 401 })));
    expect(texto()).toContain('Su sesión venció');
    expect(elemento('.estado--error button')).toBeNull();
  });

  it('should_not_query_and_should_explain_when_range_exceeds_31_days', async () => {
    await crear(of(RESPUESTA));
    const desde = elemento('#desde') as HTMLInputElement;
    desde.value = '2026-09-01';
    desde.dispatchEvent(new Event('input'));
    (elemento('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(consultar).toHaveBeenCalledTimes(1);
    expect(elemento('#errores-filtro')?.textContent).toContain('no puede superar 31 días');
  });

  it('should_cancel_the_previous_request_when_a_new_one_starts', async () => {
    const primera = new Subject<RespuestaMovimientos>();
    await crear(primera);
    expect(primera.observed).toBe(true);
    consultar.mockReturnValue(of(RESPUESTA));
    (elemento('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    expect(primera.observed).toBe(false);
  });
});
