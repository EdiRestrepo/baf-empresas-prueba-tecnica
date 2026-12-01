import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { credencialesInterceptor, sesionInterceptor } from '../../core/http/seguridad.interceptors';
import { MockApi } from '../../mock-api/mock-api';
import { MOCK_API, mockApiInterceptor } from '../../mock-api/mock-api.interceptor';
import { MockControl } from '../../mock-api/mock-control';
import { TransferenciaPage } from './transferencia-page';

const TOKEN_CSRF = 'token-csrf-integracion';
const DATOS: Record<string, string> = {
  cuentaDestino: '77810023154', cuentaDestinoConfirmacion: '77810023154', tipoDocumento: 'NIT', numeroDocumento: '900123456',
  nombre: 'Empaques del Eje S.A.S.', monto: '12.500.000', concepto: 'Factura FE-2290', otp: '482913',
};

/**
 * Reproduce INC-4471 contra la API simulada con toda la cadena real de interceptores:
 * el core aplica el débito pero el gateway responde 504; el reintento debe devolver el MISMO resultado.
 */
describe('Transferencia contra la API simulada (regresión INC-4471)', () => {
  let fixture: ComponentFixture<TransferenciaPage>;
  const raiz = () => fixture.nativeElement as HTMLElement;
  const boton = (nombre: RegExp) => [...raiz().querySelectorAll('button')].find((b) => nombre.test(b.textContent ?? ''))!;

  async function esperar(fragmento: string): Promise<void> {
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(raiz().textContent).toContain(fragmento);
    });
  }

  beforeEach(async () => {
    document.cookie = `csrf=${TOKEN_CSRF}; path=/`;
    await TestBed.configureTestingModule({
      imports: [TransferenciaPage],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([credencialesInterceptor, sesionInterceptor, mockApiInterceptor])),
        { provide: MOCK_API, useValue: new MockApi(Date.now, TOKEN_CSRF) },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(TransferenciaPage);
    fixture.detectChanges();
    Object.entries(DATOS).forEach(([id, valor]) => {
      const control = raiz().querySelector(`#${id}`) as HTMLInputElement;
      control.value = valor;
      control.dispatchEvent(new Event(control instanceof HTMLSelectElement ? 'change' : 'input'));
    });
    fixture.detectChanges();
  });

  it('should_not_duplicate_the_debit_when_the_user_retries_after_a_gateway_timeout', async () => {
    const control = TestBed.inject(MockControl);
    boton(/Revisar transferencia/).click();
    fixture.detectChanges();

    control.errorForzado.set('TIMEOUT_504');
    boton(/Confirmar transferencia/).click();
    await esperar('No recibimos confirmación');

    control.errorForzado.set('NINGUNO');
    boton(/Reintentar envío/).click();
    await esperar('Transferencia realizada');

    // 000812 es el primer débito del core simulado; con una clave nueva habría sido 000813 (el doble débito del piloto).
    expect(raiz().textContent).toContain('-000812');
    expect(raiz().textContent).not.toContain('-000813');
  });

  it('should_send_the_csrf_token_from_the_cookie_so_the_post_is_accepted', async () => {
    boton(/Revisar transferencia/).click();
    fixture.detectChanges();
    boton(/Confirmar transferencia/).click();
    await esperar('Transferencia realizada');
  });
});
