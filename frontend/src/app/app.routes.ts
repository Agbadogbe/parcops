import { Routes } from '@angular/router';
import { adminGuard, authGuard, inviteGuard } from './core/auth.guard';
import { Coque } from './layout/coque';

export const routes: Routes = [
  {
    path: 'connexion',
    canActivate: [inviteGuard],
    title: 'Connexion · ParcOps',
    loadComponent: () => import('./pages/connexion/connexion').then((m) => m.Connexion),
  },
  {
    path: '',
    component: Coque,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'tableau-de-bord' },
      {
        path: 'tableau-de-bord',
        title: "Vue d'ensemble · ParcOps",
        loadComponent: () => import('./pages/tableau/tableau').then((m) => m.Tableau),
      },
      {
        path: 'serveurs',
        title: 'Serveurs · ParcOps',
        loadComponent: () => import('./pages/serveurs/serveurs').then((m) => m.Serveurs),
      },
      {
        path: 'serveurs/nouveau',
        canActivate: [adminGuard],
        title: 'Nouveau serveur · ParcOps',
        loadComponent: () => import('./pages/serveur-form/serveur-form').then((m) => m.ServeurForm),
      },
      {
        path: 'serveurs/:id',
        title: 'Serveur · ParcOps',
        loadComponent: () => import('./pages/serveur-form/serveur-form').then((m) => m.ServeurForm),
      },
      {
        path: 'inventaire',
        title: 'Inventaire Ansible · ParcOps',
        loadComponent: () => import('./pages/inventaire/inventaire').then((m) => m.Inventaire),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
