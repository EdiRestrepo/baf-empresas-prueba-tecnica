import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { RespuestaMovimientos } from '../../core/api/api.models';
import { API_BASE, CUENTA_CONSULTA, LIMITE_PAGINA_DEFECTO } from '../../core/config/app.constants';

export interface FiltroMovimientos {
  desde: string;
  hasta: string;
  texto?: string;
  cursor?: string;
  limite?: number;
}

@Injectable({ providedIn: 'root' })
export class MovimientosService {
  private readonly http = inject(HttpClient);

  consultar(filtro: FiltroMovimientos): Observable<RespuestaMovimientos> {
    const { desde, hasta, texto, cursor, limite = LIMITE_PAGINA_DEFECTO } = filtro;
    const campos: Record<string, string> = { desde, hasta, limite: String(limite) };
    if (texto) campos['texto'] = texto;
    if (cursor) campos['cursor'] = cursor;
    return this.http.get<RespuestaMovimientos>(`${API_BASE}/cuentas/${CUENTA_CONSULTA}/movimientos`, {
      params: new HttpParams({ fromObject: campos }),
      withCredentials: true,
    });
  }
}
