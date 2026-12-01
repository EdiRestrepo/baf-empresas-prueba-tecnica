import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { TimeoutError } from 'rxjs';
import { interpretarFallo } from './transferencia.errores';

const http = (status: number, error: unknown = null, headers = new HttpHeaders()) =>
  new HttpErrorResponse({ status, error, headers });

describe('interpretarFallo', () => {
  it.each([
    [504, 'gateway timeout'],
    [502, 'bad gateway'],
    [500, 'error interno'],
    [0, 'error de red'],
  ])('should_allow_safe_retry_and_warn_it_may_have_been_applied_when_%s', (estado) => {
    const fallo = interpretarFallo(http(estado));
    expect(fallo.tipo).toBe('reintentable');
    expect(fallo.mensaje).toContain('PUEDE haberse realizado');
    expect(fallo.mensaje).toContain('No cree una transferencia nueva');
  });

  it('should_treat_client_timeout_as_unknown_result', () => {
    expect(interpretarFallo(new TimeoutError()).tipo).toBe('reintentable');
  });

  it('should_tell_how_long_to_wait_on_429', () => {
    const fallo = interpretarFallo(http(429, null, new HttpHeaders({ 'Retry-After': '12' })));
    expect(fallo).toMatchObject({ tipo: 'reintentable' });
    expect(fallo.mensaje).toContain('NO se realizó');
    expect(fallo.mensaje).toContain('12 segundos');
  });

  it.each([
    ['OTP_INVALIDO', 'Token Andino'],
    ['FONDOS_INSUFICIENTES', 'fondos'],
    ['LIMITE_EXCEDIDO', 'límite transaccional'],
    ['CUENTA_DESTINO_INVALIDA', 'cuenta destino'],
  ])('should_reject_with_specific_message_for_%s', (codigo, fragmento) => {
    const fallo = interpretarFallo(http(422, { codigo, mensaje: 'x' }));
    expect(fallo).toMatchObject({ tipo: 'rechazada', limpiarOtp: true });
    expect(fallo.mensaje).toContain(fragmento);
    expect(fallo.mensaje).toContain('NO se realizó');
  });

  it('should_reject_and_keep_data_on_expired_session', () => {
    const fallo = interpretarFallo(http(401));
    expect(fallo).toMatchObject({ tipo: 'rechazada' });
    expect(fallo.mensaje).toContain('sesión venció');
  });

  it('should_not_expose_server_detail_on_unknown_4xx', () => {
    const fallo = interpretarFallo(http(409, { codigo: 'X', mensaje: 'detalle interno del core' }));
    expect(fallo.mensaje).not.toContain('detalle interno');
    expect(fallo.tipo).toBe('rechazada');
  });
});
