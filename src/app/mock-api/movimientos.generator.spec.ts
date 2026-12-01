import { Movimiento } from '../core/api/api.models';
import { TOTAL_DEBITOS, TOTAL_MOVIMIENTOS, TOTAL_USD, generarMovimientos } from './movimientos.generator';

describe('generarMovimientos (regla del enunciado 4.1)', () => {
  let movimientos: Movimiento[];

  beforeAll(() => {
    movimientos = generarMovimientos();
  });

  it('should_generate_50000_sequential_ids', () => {
    expect(movimientos).toHaveLength(TOTAL_MOVIMIENTOS);
    expect(movimientos[0].id).toBe('MOV-000001');
    expect(movimientos[TOTAL_MOVIMIENTOS - 1].id).toBe('MOV-050000');
  });

  it('should_split_currencies_and_natures_exactly', () => {
    const usd = movimientos.filter((m) => m.moneda === 'USD').length;
    const debitos = movimientos.filter((m) => m.naturaleza === 'D').length;
    expect(usd).toBe(TOTAL_USD);
    expect(movimientos.length - usd).toBe(46_000);
    expect(debitos).toBe(TOTAL_DEBITOS);
  });

  it('should_keep_transaction_dates_within_october_2026_and_ordered', () => {
    const fechas = movimientos.map((m) => m.fechaTransaccion);
    expect(fechas[0]).toBe('2026-10-01');
    expect(fechas[fechas.length - 1]).toBe('2026-10-31');
    expect([...fechas].sort()).toEqual(fechas);
  });

  it('should_move_weekend_accounting_date_to_next_monday', () => {
    const sabado = movimientos.find((m) => m.fechaTransaccion === '2026-10-17');
    const domingo = movimientos.find((m) => m.fechaTransaccion === '2026-10-18');
    const viernes = movimientos.find((m) => m.fechaTransaccion === '2026-10-16');
    expect(sabado?.fechaContable).toBe('2026-10-19');
    expect(domingo?.fechaContable).toBe('2026-10-19');
    expect(viernes?.fechaContable).toBe('2026-10-16');
  });

  it('should_respect_amount_ranges_per_currency', () => {
    const cop = movimientos.filter((m) => m.moneda === 'COP').map((m) => Number(m.monto));
    const usd = movimientos.filter((m) => m.moneda === 'USD').map((m) => Number(m.monto));
    expect(Math.min(...cop)).toBeGreaterThanOrEqual(1000);
    expect(Math.max(...cop)).toBeLessThanOrEqual(80_000_000);
    expect(Math.min(...usd)).toBeGreaterThanOrEqual(50);
    expect(Math.max(...usd)).toBeLessThanOrEqual(120_000);
  });

  it('should_use_foreign_trade_descriptions_only_in_usd', () => {
    const exclusivas = ['Abono exportación', 'Pago proveedor exterior'];
    const enCop = movimientos.filter((m) => m.moneda === 'COP' && exclusivas.includes(m.descripcion));
    expect(enCop).toHaveLength(0);
  });

  it('should_be_deterministic_with_fixed_seed', () => {
    expect(generarMovimientos().slice(0, 100)).toEqual(movimientos.slice(0, 100));
  });
});
