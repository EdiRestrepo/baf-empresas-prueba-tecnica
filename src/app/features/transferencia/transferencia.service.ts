import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, timeout } from 'rxjs';
import { API_BASE, TIMEOUT_ENVIO_MS } from '../../core/config/app.constants';
import { SolicitudTransferencia, TransferenciaCreada } from './transferencia.models';

@Injectable({ providedIn: 'root' })
export class TransferenciaService {
  private readonly http = inject(HttpClient);

  /**
   * Un solo POST, sin reintentos automáticos: reintentar es decisión del usuario y
   * siempre con la misma clave de idempotencia (la genera la pantalla una vez por operación).
   */
  enviar(solicitud: SolicitudTransferencia, claveIdempotencia: string): Observable<TransferenciaCreada> {
    return this.http
      .post<TransferenciaCreada>(`${API_BASE}/transferencias`, solicitud, {
        headers: { 'Idempotency-Key': claveIdempotencia },
      })
      .pipe(timeout(TIMEOUT_ENVIO_MS));
  }
}
