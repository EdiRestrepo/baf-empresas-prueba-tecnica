import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MockPanel } from './mock-api/mock-panel';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, MockPanel],
  template: `
    <a class="saltar-contenido" href="#contenido">Saltar al contenido</a>
    <header class="cabecera"><span class="cabecera__marca">BAF Empresas</span></header>
    <main id="contenido" tabindex="-1" class="contenido"><router-outlet /></main>
    <footer class="pie"><app-mock-panel /></footer>
  `,
})
export class App {}
