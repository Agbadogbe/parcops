import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = (_route, etat) => {
  const auth = inject(AuthService);
  return auth.connecte() || inject(Router).createUrlTree(['/connexion'], { queryParams: { retour: etat.url } });
};

export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.estAdmin() || inject(Router).createUrlTree(['/serveurs']);
};

export const inviteGuard: CanActivateFn = () => {
  return !inject(AuthService).connecte() || inject(Router).createUrlTree(['/tableau-de-bord']);
};
