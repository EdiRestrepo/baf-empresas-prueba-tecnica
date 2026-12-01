import { centavosATexto, formatearMonto, textoACentavos } from './dinero';

describe('dinero', () => {
  it('should_format_with_colombian_separators_and_currency_code', () => {
    expect(formatearMonto('1850000.00', 'COP')).toBe('1.850.000,00 COP');
    expect(formatearMonto('18420.50', 'USD')).toBe('18.420,50 USD');
    expect(formatearMonto('1291500233400.00', 'COP')).toBe('1.291.500.233.400,00 COP');
  });

  it('should_not_group_amounts_below_one_thousand', () => {
    expect(formatearMonto('999.90', 'COP')).toBe('999,90 COP');
  });

  it('should_convert_between_cents_and_text_without_losing_precision', () => {
    expect(centavosATexto(185000000)).toBe('1850000.00');
    expect(centavosATexto(5)).toBe('0.05');
    expect(textoACentavos('27350000.00')).toBe(2735000000);
    expect(textoACentavos(centavosATexto(123456789))).toBe(123456789);
  });
});
