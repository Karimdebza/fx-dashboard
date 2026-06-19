import { Routes } from '@angular/router';
import { Dashboard } from './components/dashboard/dashboard';

export const routes: Routes = [
  { path: '', component: Dashboard },
  {
    path: 'backtest',
    loadComponent: () => import('./components/backtest-page/backtest-page').then(m => m.BacktestPage),
  },
  {
    path: 'compare',
    loadComponent: () => import('./components/compare-page/compare-page').then(m => m.ComparePage),
  },
  { path: '**', redirectTo: '' },
];
