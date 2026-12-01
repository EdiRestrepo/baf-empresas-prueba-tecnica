export type Moneda = 'COP' | 'USD';
export type Naturaleza = 'D' | 'C';

/** Los montos viajan como texto decimal con dos decimales: nunca se convierten a number. */
export interface Movimiento {
  id: string;
  fechaContable: string;
  fechaTransaccion: string;
  descripcion: string;
  referencia: string;
  naturaleza: Naturaleza;
  monto: string;
  moneda: Moneda;
}

export interface ResumenMoneda {
  moneda: Moneda;
  cantidad: number;
  totalDebitos: string;
  totalCreditos: string;
}

export interface RespuestaMovimientos {
  movimientos: Movimiento[];
  siguienteCursor: string | null;
  resumen: ResumenMoneda[];
}

export interface ErrorApi {
  codigo: string;
  mensaje: string;
}
