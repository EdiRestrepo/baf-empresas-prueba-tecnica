import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'movimientos' },
  {
    path: 'movimientos',
    title: 'Consulta de movimientos · BAF Empresas',
    loadComponent: () => import('./features/movimientos/movimientos-page').then((m) => m.MovimientosPage),
  },
];
