export type Aleatorio = () => number;

/** mulberry32: generador determinista; la misma semilla produce siempre los mismos datos. */
export function crearPrng(semilla: number): Aleatorio {
  let estado = semilla >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function enteroEntre(azar: Aleatorio, minimo: number, maximo: number): number {
  return minimo + Math.floor(azar() * (maximo - minimo + 1));
}

export function elegir<T>(azar: Aleatorio, opciones: readonly T[]): T {
  return opciones[Math.floor(azar() * opciones.length)];
}

/** Arreglo de `total` banderas con exactamente `cantidad` verdaderas, en posiciones barajadas (Fisher-Yates). */
export function banderasExactas(total: number, cantidad: number, azar: Aleatorio): Uint8Array {
  const banderas = new Uint8Array(total).fill(1, 0, cantidad);
  for (let i = total - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [banderas[i], banderas[j]] = [banderas[j], banderas[i]];
  }
  return banderas;
}
