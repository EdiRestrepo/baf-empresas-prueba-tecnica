import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SesionAviso } from './core/session/sesion-aviso';
import { MockPanel } from './mock-api/mock-panel';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MockPanel, SesionAviso],
  template: `
    <a class="saltar-contenido" href="#contenido">Saltar al contenido</a>
    <header class="cabecera">
      <span class="cabecera__marca">BAF Empresas</span>
      <nav aria-label="Principal" class="cabecera__nav">
        <a routerLink="/movimientos" routerLinkActive="activo" ariaCurrentWhenActive="page">Consulta de movimientos</a>
        <a routerLink="/transferencia" routerLinkActive="activo" ariaCurrentWhenActive="page">Transferencia a tercero</a>
      </nav>
    </header>
    <main id="contenido" tabindex="-1" class="contenido"><router-outlet /></main>
    <footer class="pie"><app-mock-panel /></footer>
    <app-sesion-aviso />
  `,
})
export class App {}
