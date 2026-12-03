import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

/** Ajoute le jeton JWT aux appels de l'API et déconnecte si le jeton a expiré. */
export const authInterceptor: HttpInterceptorFn = (requete, suivant) => {
  const auth = inject(AuthService);
  const jeton = auth.jeton;
  const estApi = requete.url.startsWith('/api/');
  const avecJeton = jeton && estApi ? requete.clone({ setHeaders: { Authorization: `Bearer ${jeton}` } }) : requete;

  return suivant(avecJeton).pipe(
    catchError((erreur: unknown) => {
      if (erreur instanceof HttpErrorResponse && erreur.status === 401 && jeton) {
        auth.deconnexion();
      }
      return throwError(() => erreur);
    }),
  );
};
