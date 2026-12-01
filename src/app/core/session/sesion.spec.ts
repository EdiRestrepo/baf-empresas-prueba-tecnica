import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { credencialesInterceptor, sesionInterceptor } from '../http/seguridad.interceptors';
import { SesionAviso } from './sesion-aviso';
import { SesionService } from './sesion.service';
import { verificarAccesibilidad } from '../../../testing/axe';

describe('Sesión', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    document.cookie = 'csrf=abc123; path=/';
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([credencialesInterceptor, sesionInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => vi.useRealTimers());

  describe('interceptores', () => {
    it('should_send_credentials_and_csrf_token_only_on_post', () => {
      const cliente = TestBed.inject(HttpClient);
      cliente.post('/api/v1/transferencias', {}).subscribe();
      cliente.get('/api/v1/cuentas').subscribe();
      const post = http.expectOne('/api/v1/transferencias');
      const get = http.expectOne('/api/v1/cuentas');
      expect(post.request.headers.get('X-CSRF-Token')).toBe('abc123');
      expect(post.request.withCredentials).toBe(true);
      expect(get.request.headers.has('X-CSRF-Token')).toBe(false);
      expect(get.request.withCredentials).toBe(true);
    });

    it('should_read_remaining_session_time_from_success_and_error_responses', () => {
      const sesion = TestBed.inject(SesionService);
      const cliente = TestBed.inject(HttpClient);
      cliente.get('/api/v1/a').subscribe();
      http.expectOne('/api/v1/a').flush({}, { headers: { 'X-Sesion-Expira-En': '300' } });
      expect(sesion.segundosRestantes()).toBe(300);

      cliente.get('/api/v1/b').subscribe({ error: () => undefined });
      http.expectOne('/api/v1/b').flush({}, { status: 401, statusText: 'x', headers: { 'X-Sesion-Expira-En': '0' } });
      expect(sesion.vencida()).toBe(true);
    });
  });

  describe('SesionService', () => {
    it('should_warn_when_60_seconds_or_less_remain_and_then_expire', () => {
      vi.useFakeTimers();
      const sesion = TestBed.inject(SesionService);
      sesion.registrarExpiracion(300);
      expect(sesion.porVencer()).toBe(false);
      vi.advanceTimersByTime(239_000);
      expect(sesion.porVencer()).toBe(false);
      vi.advanceTimersByTime(1_000);
      expect(sesion.segundosRestantes()).toBe(60);
      expect(sesion.porVencer()).toBe(true);
      vi.advanceTimersByTime(60_000);
      expect(sesion.vencida()).toBe(true);
      expect(sesion.porVencer()).toBe(false);
    });

    it('should_post_to_renew_endpoint', () => {
      TestBed.inject(SesionService).renovar().subscribe();
      const peticion = http.expectOne('/api/v1/sesion/renovar');
      expect(peticion.request.method).toBe('POST');
      peticion.flush(null, { status: 204, statusText: 'No Content', headers: { 'X-Sesion-Expira-En': '300' } });
      expect(TestBed.inject(SesionService).segundosRestantes()).toBe(300);
    });
  });

  describe('SesionAviso', () => {
    it('should_open_the_dialog_when_about_to_expire_and_extend_on_click_with_no_axe_violations', async () => {
      const fixture = TestBed.createComponent(SesionAviso);
      fixture.detectChanges();
      const dialogo = (fixture.nativeElement as HTMLElement).querySelector('dialog')!;
      expect(dialogo.hasAttribute('open')).toBe(false);

      TestBed.inject(SesionService).registrarExpiracion(30);
      fixture.detectChanges();
      expect(dialogo.hasAttribute('open')).toBe(true);
      expect(dialogo.textContent).toContain('Su sesión está por vencer');
      await verificarAccesibilidad(fixture.nativeElement);

      (dialogo.querySelector('button') as HTMLButtonElement).click();
      http.expectOne('/api/v1/sesion/renovar').flush(null, { status: 204, statusText: 'No Content', headers: { 'X-Sesion-Expira-En': '300' } });
      fixture.detectChanges();
      expect(dialogo.hasAttribute('open')).toBe(false);
    });

    it('should_tell_that_the_session_expired_without_offering_to_extend', () => {
      const fixture = TestBed.createComponent(SesionAviso);
      TestBed.inject(SesionService).registrarExpiracion(0);
      fixture.detectChanges();
      const dialogo = (fixture.nativeElement as HTMLElement).querySelector('dialog')!;
      expect(dialogo.textContent).toContain('Su sesión venció');
      expect(dialogo.textContent).not.toContain('Extender sesión');
    });
  });
});
