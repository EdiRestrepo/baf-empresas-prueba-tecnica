export interface EntradaVentana {
  scrollTop: number;
  alturaVista: number;
  alturaFila: number;
  total: number;
  colchon: number;
}

export interface Ventana {
  inicio: number;
  fin: number;
  rellenoArriba: number;
  rellenoAbajo: number;
}

/** Filas a dibujar para un scroll dado: O(1), sin recorrer la lista. Los rellenos conservan la altura total. */
export function calcularVentana({ scrollTop, alturaVista, alturaFila, total, colchon }: EntradaVentana): Ventana {
  const primeraVisible = Math.floor(Math.max(0, scrollTop) / alturaFila);
  const cantidadVisible = Math.ceil(alturaVista / alturaFila);
  const inicio = Math.max(0, Math.min(primeraVisible - colchon, total));
  const fin = Math.max(inicio, Math.min(total, primeraVisible + cantidadVisible + colchon));
  return { inicio, fin, rellenoArriba: inicio * alturaFila, rellenoAbajo: (total - fin) * alturaFila };
}

export const ventanasIguales = (a: Ventana, b: Ventana): boolean => a.inicio === b.inicio && a.fin === b.fin;
