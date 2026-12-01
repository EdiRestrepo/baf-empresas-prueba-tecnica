import { RespuestaMovimientos } from '../core/api/api.models';
import { textoACentavos } from '../core/format/dinero';
import { MockApi, SESION_TTL_SEGUNDOS } from './mock-api';
import { MockConfig, MockRequest } from './mock-api.types';
import { obtenerMovimientos } from './movimientos.generator';

const CONFIG: MockConfig = { demoraMs: 0, errorForzado: 'NINGUNO', ttlSesionSeg: SESION_TTL_SEGUNDOS };
const RUTA_MOVIMIENTOS = '/api/v1/cuentas/0457-332190-88/movimientos';
const CLAVE = '7c1e4a90-0d2b-4f61-9a55-1b8e33f0c2a1';
const TRANSFERENCIA = {
  cuentaOrigen: '0457-332190-88',
  cuentaDestino: '77810023154',
  tipoDocumentoBeneficiario: 'NIT',
  numeroDocumentoBeneficiario: '900123456',
  nombreBeneficiario: 'Empaques del Eje S.A.S.',
  monto: '12500000.00',
  moneda: 'COP',
  concepto: 'Factura FE-2290',
  otp: '482913',
};

function consulta(parametros: Record<string, string>): MockRequest {
  return { metodo: 'GET', ruta: RUTA_MOVIMIENTOS, parametros, cabeceras: {}, cuerpo: null };
}

const encadenar = (id: string) => btoa(JSON.stringify({ p: id }));

describe('MockApi', () => {
  let ahora: number;
  let api: MockApi;

  const transferir = (cuerpo: object = TRANSFERENCIA, clave = CLAVE, config = CONFIG) =>
    api.procesar(
      {
        metodo: 'POST',
        ruta: '/api/v1/transferencias',
        parametros: {},
        cabeceras: { 'idempotency-key': clave, 'x-csrf-token': api.tokenCsrf },
        cuerpo,
      },
      config,
    );

  beforeEach(() => {
    ahora = 1_000_000;
    api = new MockApi(() => ahora, 'token-csrf-prueba', obtenerMovimientos);
  });

  describe('GET movimientos', () => {
    it('should_return_first_page_with_summary_over_all_filtered_movements', () => {
      const res = api.procesar(consulta({ desde: '2026-10-01', hasta: '2026-10-31' }), CONFIG);
      const cuerpo = res.cuerpo as RespuestaMovimientos;
      expect(res.estado).toBe(200);
      expect(cuerpo.movimientos).toHaveLength(50);
      expect(cuerpo.siguienteCursor).not.toBeNull();
      expect(cuerpo.resumen.map((r) => [r.moneda, r.cantidad])).toEqual([['COP', 46000], ['USD', 4000]]);
      expect(res.cabeceras['x-sesion-expira-en']).toBe('300');
    });

    it('should_page_with_cursor_until_the_last_page_returns_null_cursor', () => {
      const base = { desde: '2026-10-15', hasta: '2026-10-15', limite: '200' };
      const primera = api.procesar(consulta(base), CONFIG).cuerpo as RespuestaMovimientos;
      const segunda = api.procesar(consulta({ ...base, cursor: primera.siguienteCursor! }), CONFIG).cuerpo as RespuestaMovimientos;
      const dia = obtenerMovimientos().filter((m) => m.fechaTransaccion === '2026-10-15');
      expect(segunda.movimientos[0].id).toBe(dia[200].id);
      const ultima = api.procesar(consulta({ ...base, cursor: encadenar(dia[dia.length - 2].id) }), CONFIG).cuerpo as RespuestaMovimientos;
      expect(ultima.movimientos).toEqual([dia[dia.length - 1]]);
      expect(ultima.siguienteCursor).toBeNull();
    });

    it('should_sum_debits_and_credits_in_cents_for_the_filtered_range', () => {
      const dia = obtenerMovimientos().filter((m) => m.fechaTransaccion === '2026-10-19' && m.moneda === 'COP');
      const esperado = dia.filter((m) => m.naturaleza === 'D').reduce((s, m) => s + textoACentavos(m.monto), 0);
      const cuerpo = api.procesar(consulta({ desde: '2026-10-19', hasta: '2026-10-19' }), CONFIG).cuerpo as RespuestaMovimientos;
      const cop = cuerpo.resumen.find((r) => r.moneda === 'COP')!;
      expect(textoACentavos(cop.totalDebitos)).toBe(esperado);
      expect(cop.cantidad).toBe(dia.length);
    });

    it('should_filter_by_text_in_description_or_reference', () => {
      const res = api.procesar(consulta({ desde: '2026-10-01', hasta: '2026-10-31', texto: 'gmf' }), CONFIG);
      const movimientos = (res.cuerpo as RespuestaMovimientos).movimientos;
      expect(movimientos.length).toBeGreaterThan(0);
      expect(movimientos.every((m) => /gmf/i.test(m.descripcion + m.referencia))).toBe(true);
    });

    it('should_return_empty_result_outside_october', () => {
      const res = api.procesar(consulta({ desde: '2026-09-01', hasta: '2026-09-30' }), CONFIG);
      expect((res.cuerpo as RespuestaMovimientos).movimientos).toEqual([]);
    });

    it.each([
      ['rango mayor a 31 días', { desde: '2026-09-01', hasta: '2026-10-31' }],
      ['faltan fechas', {}],
      ['texto menor a 3 caracteres', { desde: '2026-10-01', hasta: '2026-10-02', texto: 'ab' }],
      ['límite mayor a 200', { desde: '2026-10-01', hasta: '2026-10-02', limite: '201' }],
    ])('should_return_400_when_%s', (_caso, parametros) => {
      const res = api.procesar(consulta(parametros), CONFIG);
      expect(res.estado).toBe(400);
      expect(res.cuerpo).toMatchObject({ codigo: 'PARAMETROS_INVALIDOS' });
    });
  });

  describe('sesión y límites', () => {
    it('should_return_401_when_session_is_idle_longer_than_ttl', () => {
      ahora += (SESION_TTL_SEGUNDOS + 1) * 1000;
      const res = api.procesar(consulta({ desde: '2026-10-01', hasta: '2026-10-02' }), CONFIG);
      expect(res.estado).toBe(401);
    });

    it('should_return_429_with_retry_after_beyond_60_requests_per_minute', () => {
      const peticion = consulta({ desde: '2026-10-01', hasta: '2026-10-01', limite: '1' });
      const respuestas = Array.from({ length: 61 }, () => api.procesar(peticion, CONFIG));
      expect(respuestas[59].estado).toBe(200);
      expect(respuestas[60].estado).toBe(429);
      expect(Number(respuestas[60].cabeceras['retry-after'])).toBeGreaterThan(0);
    });

    it('should_force_errors_requested_by_the_control_panel', () => {
      const peticion = consulta({ desde: '2026-10-01', hasta: '2026-10-02' });
      expect(api.procesar(peticion, { ...CONFIG, errorForzado: 'ERROR_500' }).estado).toBe(500);
      expect(api.procesar(peticion, { ...CONFIG, errorForzado: 'ERROR_RED' }).estado).toBe(0);
    });
  });

  describe('POST transferencias', () => {
    it('should_reject_post_without_valid_csrf_token', () => {
      const res = api.procesar(
        { metodo: 'POST', ruta: '/api/v1/transferencias', parametros: {}, cabeceras: { 'idempotency-key': CLAVE }, cuerpo: TRANSFERENCIA },
        CONFIG,
      );
      expect(res.estado).toBe(403);
    });

    it('should_replay_original_result_with_200_when_same_key_and_same_body', () => {
      const primera = transferir();
      const repetida = transferir();
      expect(primera.estado).toBe(201);
      expect(repetida.estado).toBe(200);
      expect(repetida.cuerpo).toEqual(primera.cuerpo);
    });

    it('should_return_409_when_same_key_with_different_body', () => {
      transferir();
      expect(transferir({ ...TRANSFERENCIA, monto: '12500001.00' }).estado).toBe(409);
    });

    it('should_apply_a_second_debit_when_the_retry_uses_a_new_key', () => {
      const primera = transferir();
      const segunda = transferir(TRANSFERENCIA, 'b42d9f17-6c3e-4e0a-8f2b-77a1c5d90e64');
      expect((primera.cuerpo as { idTransferencia: string }).idTransferencia).not.toBe(
        (segunda.cuerpo as { idTransferencia: string }).idTransferencia,
      );
    });

    it('should_apply_the_operation_but_answer_504_when_gateway_times_out', () => {
      const config = { ...CONFIG, errorForzado: 'TIMEOUT_504' as const };
      expect(transferir(TRANSFERENCIA, CLAVE, config).estado).toBe(504);
      expect(transferir().estado).toBe(200);
    });

    it.each([
      ['OTP_INVALIDO', { otp: '000000' }],
      ['LIMITE_EXCEDIDO', { monto: '50000000.01' }],
      ['FONDOS_INSUFICIENTES', { monto: '45000000.00' }],
      ['CUENTA_DESTINO_INVALIDA', { cuentaDestino: '77810020000' }],
    ])('should_return_422_%s', (codigo, cambio) => {
      const res = transferir({ ...TRANSFERENCIA, ...cambio });
      expect(res.estado).toBe(422);
      expect(res.cuerpo).toMatchObject({ codigo });
    });
  });

  it('should_renew_session_with_204_and_full_ttl_header', () => {
    const res = api.procesar(
      { metodo: 'POST', ruta: '/api/v1/sesion/renovar', parametros: {}, cabeceras: { 'x-csrf-token': api.tokenCsrf }, cuerpo: null },
      CONFIG,
    );
    expect(res.estado).toBe(204);
    expect(res.cabeceras['x-sesion-expira-en']).toBe('300');
  });
});
