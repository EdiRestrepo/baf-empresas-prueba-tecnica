import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { Movimiento, RespuestaMovimientos } from '../../core/api/api.models';
import { MovimientosService } from './movimientos.service';
import { MovimientosStore } from './movimientos.store';

const movimiento = (id: string): Movimiento => ({
  id, fechaContable: '2026-10-19', fechaTransaccion: '2026-10-19', descripcion: 'GMF 4x1000',
  referencia: 'GMF-1', naturaleza: 'D', monto: '100.00', moneda: 'COP',
});
const pagina = (ids: string[], siguienteCursor: string | null, cantidad = 500): RespuestaMovimientos => ({
  movimientos: ids.map(movimiento),
  siguienteCursor,
  resumen: [{ moneda: 'COP', cantidad, totalDebitos: '0.00', totalCreditos: '0.00' }],
});
const FILTRO = { desde: '2026-10-01', hasta: '2026-10-31' };

describe('MovimientosStore', () => {
  let respuestas: Subject<RespuestaMovimientos>[];
  let consultar: ReturnType<typeof vi.fn>;
  let store: MovimientosStore;

  beforeEach(() => {
    respuestas = [];
    consultar = vi.fn().mockImplementation(() => {
      const respuesta = new Subject<RespuestaMovimientos>();
      respuestas.push(respuesta);
      return respuesta;
    });
    TestBed.configureTestingModule({
      providers: [MovimientosStore, { provide: MovimientosService, useValue: { consultar } }],
    });
    store = TestBed.inject(MovimientosStore);
  });

  it('should_show_only_the_last_search_even_if_an_older_response_arrives_later', () => {
    store.consultar({ ...FILTRO, texto: 'gmf' });
    store.consultar({ ...FILTRO, texto: 'pse' });
    expect(respuestas[0].observed).toBe(false);

    respuestas[1].next(pagina(['MOV-B'], null, 1));
    respuestas[0].next(pagina(['MOV-A'], null, 1));

    expect(store.movimientos().map((m) => m.id)).toEqual(['MOV-B']);
    expect(store.estado()).toBe('ok');
  });

  it('should_cancel_the_pending_next_page_when_a_new_query_starts', () => {
    store.consultar(FILTRO);
    respuestas[0].next(pagina(['MOV-1'], 'c1'));
    store.cargarMas();
    expect(respuestas[1].observed).toBe(true);

    store.consultar({ ...FILTRO, texto: 'nuevo' });
    expect(respuestas[1].observed).toBe(false);
    respuestas[1].next(pagina(['MOV-VIEJO'], null));
    expect(store.movimientos()).toEqual([]);
    expect(store.cargandoMas()).toBe(false);
  });

  it('should_append_pages_with_cursor_and_200_rows_and_stop_on_the_last_one', () => {
    store.consultar(FILTRO);
    respuestas[0].next(pagina(['MOV-1', 'MOV-2'], 'c1'));
    store.cargarMas();
    expect(consultar).toHaveBeenLastCalledWith({ ...FILTRO, cursor: 'c1', limite: 200 });
    respuestas[1].next(pagina(['MOV-3'], null));
    expect(store.movimientos().map((m) => m.id)).toEqual(['MOV-1', 'MOV-2', 'MOV-3']);

    store.cargarMas();
    expect(consultar).toHaveBeenCalledTimes(2);
  });

  it('should_not_request_another_page_while_one_is_in_flight', () => {
    store.consultar(FILTRO);
    respuestas[0].next(pagina(['MOV-1'], 'c1'));
    store.cargarMas();
    store.cargarMas();
    store.cargarMas();
    expect(consultar).toHaveBeenCalledTimes(2);
  });

  it('should_keep_loaded_rows_and_wait_for_manual_retry_when_a_page_fails_with_429', () => {
    store.consultar(FILTRO);
    respuestas[0].next(pagina(['MOV-1'], 'c1'));
    store.cargarMas();
    respuestas[1].error(new HttpErrorResponse({ status: 429 }));

    expect(store.estado()).toBe('ok');
    expect(store.movimientos()).toHaveLength(1);
    expect(store.errorMas()).toContain('demasiadas consultas');

    store.cargarMas();
    expect(consultar).toHaveBeenCalledTimes(2);
    store.reintentarMas();
    expect(consultar).toHaveBeenCalledTimes(3);
    expect(store.errorMas()).toBeNull();
  });

  it('should_use_empty_state_when_the_first_page_has_no_rows', () => {
    store.consultar(FILTRO);
    respuestas[0].next(pagina([], null, 0));
    expect(store.estado()).toBe('vacio');
  });
});
