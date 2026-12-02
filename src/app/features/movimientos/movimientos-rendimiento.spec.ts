import { ComponentFixture, TestBed } from '@angular/core/testing';
import { verificarAccesibilidad } from '../../../testing/axe';
import { ALTURA_FILA_PX, FILAS_COLCHON } from '../../core/config/app.constants';
import { generarMovimientos } from '../../mock-api/movimientos.generator';
import { manejarMovimientos } from '../../mock-api/movimientos.handler';
import { MovimientosTabla } from './movimientos-tabla';

const MB = 1024 * 1024;
// Las pruebas corren en Node (Vitest); se declara solo lo que se usa para no añadir @types/node.
declare const process: { memoryUsage(): { heapUsed: number } };
const PRESUPUESTO_INTERACCION_MS = 200;
const PRESUPUESTO_MEMORIA_MB = 150;
const TOTAL = 50_000;

/**
 * Medición de la vista con el mayor volumen (50.000 filas). Corre en jsdom: los tiempos son una cota
 * razonable del costo de JS/DOM, no reemplazan la medición en el navegador (ver README, «Medir en el navegador»).
 */
describe('Rendimiento de la tabla con 50.000 movimientos', () => {
  let fixture: ComponentFixture<MovimientosTabla>;
  const raiz = () => fixture.nativeElement as HTMLElement;
  const filas = () => [...raiz().querySelectorAll('tbody tr[data-fila]')];

  async function desplazarA(fila: number): Promise<number> {
    const contenedor = raiz().querySelector('.tabla-scroll') as HTMLElement;
    Object.defineProperty(contenedor, 'scrollTop', { value: fila * ALTURA_FILA_PX, configurable: true });
    const inicio = performance.now();
    contenedor.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    await fixture.whenStable();
    return performance.now() - inicio;
  }

  it('should_draw_only_the_visible_window_and_react_to_scroll_in_under_200ms', async () => {
    const heapAntes = process.memoryUsage().heapUsed;
    const movimientos = generarMovimientos();
    fixture = TestBed.createComponent(MovimientosTabla);
    fixture.componentRef.setInput('movimientos', movimientos);
    fixture.componentRef.setInput('total', TOTAL);

    const inicio = performance.now();
    fixture.detectChanges();
    await fixture.whenStable();
    const renderInicialMs = performance.now() - inicio;
    expect(filas().length).toBeLessThanOrEqual(30);

    const tiempos: number[] = [];
    for (const fila of [10_000, 25_000, 40_000, TOTAL - 5]) {
      tiempos.push(await desplazarA(fila));
      const primera = Number(filas()[0].getAttribute('aria-rowindex'));
      expect(primera).toBe(fila - FILAS_COLCHON + 2);
      expect(filas().length).toBeLessThanOrEqual(30);
    }
    expect(filas().at(-1)?.getAttribute('aria-rowindex')).toBe(String(TOTAL + 1));

    const heapMb = (process.memoryUsage().heapUsed - heapAntes) / MB;
    console.info(`[rendimiento] render inicial ${renderInicialMs.toFixed(1)} ms · scroll máx ${Math.max(...tiempos).toFixed(1)} ms · filas en DOM ${filas().length} · heap +${heapMb.toFixed(1)} MB`);
    expect(renderInicialMs).toBeLessThan(PRESUPUESTO_INTERACCION_MS);
    expect(Math.max(...tiempos)).toBeLessThan(PRESUPUESTO_INTERACCION_MS);
    expect(heapMb).toBeLessThan(PRESUPUESTO_MEMORIA_MB);
  });

  it('should_keep_table_semantics_for_assistive_technology_with_no_axe_violations', async () => {
    fixture = TestBed.createComponent(MovimientosTabla);
    fixture.componentRef.setInput('movimientos', generarMovimientos());
    fixture.componentRef.setInput('total', TOTAL);
    fixture.detectChanges();
    await desplazarA(20_000);
    expect(raiz().querySelector('table')?.getAttribute('aria-rowcount')).toBe(String(TOTAL + 1));
    await verificarAccesibilidad(raiz());
  });

  it('should_answer_a_200_row_page_over_the_whole_month_in_under_200ms_in_the_simulated_api', () => {
    const todos = generarMovimientos();
    const inicio = performance.now();
    const res = manejarMovimientos(
      { metodo: 'GET', ruta: '', parametros: { desde: '2026-10-01', hasta: '2026-10-31', limite: '200' }, cabeceras: {}, cuerpo: null },
      todos,
    );
    const ms = performance.now() - inicio;
    console.info(`[rendimiento] API simulada, página de 200 sobre 50.000: ${ms.toFixed(1)} ms`);
    expect(res.estado).toBe(200);
    expect(ms).toBeLessThan(PRESUPUESTO_INTERACCION_MS);
  });
});
