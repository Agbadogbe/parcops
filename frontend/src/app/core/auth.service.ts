import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { Jeton, Utilisateur } from './models';

const CLE_SESSION = 'parcops.session';

interface SessionStockee {
  jeton: string;
  utilisateur: Utilisateur;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly session = signal<SessionStockee | null>(this.lire());

  readonly utilisateur = computed(() => this.session()?.utilisateur ?? null);
  readonly connecte = computed(() => this.session() !== null);
  readonly estAdmin = computed(() => this.utilisateur()?.role === 'admin');

  get jeton(): string | null {
    return this.session()?.jeton ?? null;
  }

  connexion(email: string, motDePasse: string): Observable<Jeton> {
    // L'API suit le flux OAuth2 « password » : formulaire urlencodé, champ username.
    const corps = new HttpParams().set('username', email.trim()).set('password', motDePasse);
    return this.http.post<Jeton>('/api/auth/connexion', corps).pipe(
      tap((reponse) => {
        const session = { jeton: reponse.access_token, utilisateur: reponse.utilisateur };
        localStorage.setItem(CLE_SESSION, JSON.stringify(session));
        this.session.set(session);
      }),
    );
  }

  deconnexion(): void {
    localStorage.removeItem(CLE_SESSION);
    this.session.set(null);
    this.router.navigateByUrl('/connexion');
  }

  private lire(): SessionStockee | null {
    try {
      const brut = localStorage.getItem(CLE_SESSION);
      return brut ? (JSON.parse(brut) as SessionStockee) : null;
    } catch {
      return null;
    }
  }
}
