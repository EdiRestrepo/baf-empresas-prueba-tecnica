import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'movimientos' },
  {
    path: 'movimientos',
    title: 'Consulta de movimientos · BAF Empresas',
    loadComponent: () => import('./features/movimientos/movimientos-page').then((m) => m.MovimientosPage),
  },
  {
    path: 'transferencia',
    title: 'Transferencia a tercero · BAF Empresas',
    loadComponent: () => import('./features/transferencia/transferencia-page').then((m) => m.TransferenciaPage),
  },
];
