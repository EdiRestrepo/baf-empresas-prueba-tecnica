import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { SesionService } from './sesion.service';

/** Aviso modal nativo (<dialog>): atrapa el foco y lo devuelve al campo que el usuario estaba llenando. */
@Component({
  selector: 'app-sesion-aviso',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialogo role="alertdialog" class="aviso-sesion" aria-labelledby="aviso-titulo" aria-describedby="aviso-texto">
      @if (sesion.vencida()) {
        <h2 id="aviso-titulo">Su sesión venció</h2>
        <p id="aviso-texto">
          Inicie sesión de nuevo para continuar. Lo que escribió sigue en pantalla mientras no recargue la página.
        </p>
        <button type="button" class="boton" (click)="cerrar()">Entendido</button>
      } @else {
        <h2 id="aviso-titulo">Su sesión está por vencer</h2>
        <p id="aviso-texto">
          Vence en {{ sesion.segundosRestantes() }} segundos. Extiéndala para no perder lo que está escribiendo.
        </p>
        <button type="button" class="boton" (click)="extender()">Extender sesión</button>
      }
    </dialog>
  `,
})
export class SesionAviso {
  protected readonly sesion = inject(SesionService);
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');

  constructor() {
    effect(() => {
      const visible = this.sesion.porVencer() || this.sesion.vencida();
      const dialogo = this.dialogo().nativeElement;
      const abierto = dialogo.hasAttribute('open');
      if (visible && !abierto) this.abrir(dialogo);
      if (!visible && abierto) this.cerrar();
    });
  }

  protected extender(): void {
    this.sesion.renovar().subscribe({ error: () => undefined });
  }

  protected cerrar(): void {
    const dialogo = this.dialogo().nativeElement;
    if (typeof dialogo.close === 'function') dialogo.close();
    else dialogo.removeAttribute('open');
  }

  private abrir(dialogo: HTMLDialogElement): void {
    if (typeof dialogo.showModal === 'function') dialogo.showModal();
    else dialogo.setAttribute('open', '');
  }
}
