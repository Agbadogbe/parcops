import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { Confirmation } from '../ui/confirmation';
import { Logo } from './logo';

@Component({
  selector: 'app-coque',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Logo, Confirmation],
  template: `
    <header class="entete-app">
      <div class="entete-app__haut">
        <a routerLink="/"><app-logo /></a>
        <span class="separateur" aria-hidden="true">/</span>
        <span class="texte">Parc principal</span>

        @if (auth.utilisateur(); as u) {
          <div class="compte">
            <span class="compte__nom" [title]="u.email">{{ u.nom }}</span>
            <span class="pastille mono">{{ u.role }}</span>
            <button type="button" class="bouton bouton--petit" (click)="auth.deconnexion()">Déconnexion</button>
          </div>
        }
      </div>
      <nav class="onglets" aria-label="Navigation principale">
        <a routerLink="/tableau-de-bord" routerLinkActive="actif" ariaCurrentWhenActive="page">Vue d'ensemble</a>
        <a routerLink="/serveurs" routerLinkActive="actif" ariaCurrentWhenActive="page">Serveurs</a>
        <a routerLink="/inventaire" routerLinkActive="actif" ariaCurrentWhenActive="page">Inventaire Ansible</a>
      </nav>
    </header>
    <main class="page"><router-outlet /></main>
    <app-confirmation />
  `,
})
export class Coque {
  protected readonly auth = inject(AuthService);
}
