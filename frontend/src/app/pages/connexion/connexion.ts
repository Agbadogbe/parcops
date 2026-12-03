import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { messageErreur } from '../../core/erreurs';
import { Logo } from '../../layout/logo';

@Component({
  selector: 'app-connexion',
  imports: [ReactiveFormsModule, Logo],
  template: `
    <div class="connexion">
      <div class="connexion__haut"><app-logo /></div>
      <div class="connexion__centre">
        <div class="connexion__carte carte">
          <form class="carte__corps" [formGroup]="formulaire" (ngSubmit)="valider()">
            <div>
              <h1>Connexion</h1>
              <p class="texte">Accès à l'inventaire du parc.</p>
            </div>

            <label class="champ">
              <span>Email</span>
              <input type="email" formControlName="email" autocomplete="username" />
            </label>
            <label class="champ">
              <span>Mot de passe</span>
              <input type="password" formControlName="motDePasse" autocomplete="current-password" />
            </label>

            @if (erreur()) {
              <p class="alerte" role="alert">{{ erreur() }}</p>
            }
            <button type="submit" class="bouton bouton--principal" [disabled]="envoi()">
              {{ envoi() ? 'Connexion…' : 'Se connecter' }}
            </button>
          </form>
          <div class="carte__pied connexion__demo">
            <span class="etiquette">Comptes de démonstration</span>
            <div><span>admin&#64;parcops.local</span><span>admin1234</span></div>
            <div><span>lecteur&#64;parcops.local</span><span>lecteur1234</span></div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class Connexion {
  /** URL demandée avant la redirection vers la connexion (query param `retour`). */
  readonly retour = input<string>();

  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly erreur = signal('');
  protected readonly envoi = signal(false);

  protected readonly formulaire = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    motDePasse: ['', Validators.required],
  });

  valider(): void {
    if (this.formulaire.invalid) {
      this.formulaire.markAllAsTouched();
      this.erreur.set('Renseigner un email valide et le mot de passe.');
      return;
    }
    const { email, motDePasse } = this.formulaire.getRawValue();
    this.envoi.set(true);
    this.erreur.set('');
    this.auth.connexion(email, motDePasse).subscribe({
      next: () => this.router.navigateByUrl(this.retour() || '/tableau-de-bord'),
      error: (e) => {
        this.erreur.set(messageErreur(e));
        this.envoi.set(false);
      },
    });
  }
}
