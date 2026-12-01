import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE, AVISO_SESION_SEG, INTERVALO_RELOJ_MS } from '../config/app.constants';

const MS_POR_SEGUNDO = 1_000;

/**
 * Estado de la sesión según la cabecera X-Sesion-Expira-En de cada respuesta.
 * El cliente nunca ve el token: la cookie HttpOnly la maneja el navegador.
 */
@Injectable({ providedIn: 'root' })
export class SesionService {
  private readonly http = inject(HttpClient);
  private readonly venceEn = signal<number | null>(null);
  private readonly ahora = signal(Date.now());

  readonly segundosRestantes = computed(() => {
    const vence = this.venceEn();
    return vence === null ? null : Math.max(0, Math.ceil((vence - this.ahora()) / MS_POR_SEGUNDO));
  });
  readonly porVencer = computed(() => {
    const restantes = this.segundosRestantes();
    return restantes !== null && restantes > 0 && restantes <= AVISO_SESION_SEG;
  });
  readonly vencida = computed(() => this.segundosRestantes() === 0);

  constructor() {
    const reloj = setInterval(() => this.ahora.set(Date.now()), INTERVALO_RELOJ_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(reloj));
  }

  registrarExpiracion(segundos: number): void {
    this.ahora.set(Date.now());
    this.venceEn.set(this.ahora() + segundos * MS_POR_SEGUNDO);
  }

  renovar(): Observable<void> {
    return this.http.post<void>(`${API_BASE}/sesion/renovar`, null);
  }
}
