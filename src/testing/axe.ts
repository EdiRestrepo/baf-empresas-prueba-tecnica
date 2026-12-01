import axe from 'axe-core';

/** Revisión automática WCAG 2.2 AA con axe-core. El contraste no se evalúa en jsdom (no hay estilos reales). */
export async function verificarAccesibilidad(elemento: HTMLElement): Promise<void> {
  const resultado = await axe.run(elemento, {
    runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  const detalle = resultado.violations.map((v) => `${v.id}: ${v.help} -> ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
  expect(detalle).toEqual([]);
}
