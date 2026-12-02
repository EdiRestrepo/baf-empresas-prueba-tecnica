import { calcularVentana } from './ventana';

const BASE = { alturaVista: 440, alturaFila: 44, total: 50_000, colchon: 5 };

describe('calcularVentana', () => {
  it('should_render_visible_rows_plus_buffer_at_the_top', () => {
    const v = calcularVentana({ ...BASE, scrollTop: 0 });
    expect(v).toEqual({ inicio: 0, fin: 15, rellenoArriba: 0, rellenoAbajo: (50_000 - 15) * 44 });
  });

  it('should_keep_total_scroll_height_constant_for_any_position', () => {
    [0, 440, 1_000_000, 2_199_560].forEach((scrollTop) => {
      const v = calcularVentana({ ...BASE, scrollTop });
      const alto = v.rellenoArriba + (v.fin - v.inicio) * 44 + v.rellenoAbajo;
      expect(alto).toBe(50_000 * 44);
    });
  });

  it('should_never_draw_more_than_visible_rows_plus_two_buffers', () => {
    const v = calcularVentana({ ...BASE, scrollTop: 1_234_567 });
    expect(v.fin - v.inicio).toBeLessThanOrEqual(10 + 2 * 5 + 1);
  });

  it('should_clamp_at_the_end_of_the_list', () => {
    const v = calcularVentana({ ...BASE, scrollTop: 999_999_999 });
    expect(v.fin).toBe(50_000);
    expect(v.rellenoAbajo).toBe(0);
    expect(v.inicio).toBeLessThanOrEqual(v.fin);
  });

  it('should_return_an_empty_window_for_an_empty_list', () => {
    expect(calcularVentana({ ...BASE, total: 0, scrollTop: 500 })).toEqual({ inicio: 0, fin: 0, rellenoArriba: 0, rellenoAbajo: 0 });
  });
});
