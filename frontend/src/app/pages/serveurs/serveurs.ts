import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { ENVIRONNEMENTS, Environnement, STATUTS, Serveur, Tri, libelle } from '../../core/models';
import { ServeursStore } from '../../core/serveurs.store';
import { AccesSsh } from '../../ui/acces-ssh';
import { ConfirmationService } from '../../ui/confirmation';
import { EnteteTri } from '../../ui/entete-tri';
import { StatutServeur } from '../../ui/statut';

@Component({
  selector: 'app-serveurs',
  imports: [RouterLink, StatutServeur, AccesSsh, EnteteTri],
  providers: [ServeursStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="titre-page">
      <div>
        <h1>Serveurs</h1>
        <p>
          {{ store.total() }} serveur(s)
          @if (store.filtresActifs()) { correspondant aux filtres } @else { dans le parc }
        </p>
      </div>
      <div class="groupe-boutons">
        <button type="button" class="bouton bouton--petit" (click)="testerTout()"
                [disabled]="store.verificationEnCours() || !store.total()">
          Tester les {{ store.total() }} serveurs
        </button>
        @if (auth.estAdmin()) {
          <a routerLink="/serveurs/nouveau" class="bouton bouton--principal bouton--petit">Ajouter un serveur</a>
        }
      </div>
    </div>

    <div class="filtres">
      <input type="search" placeholder="Rechercher un nom, une IP ou un système" aria-label="Rechercher"
             [value]="store.recherche()" (input)="store.rechercher($any($event.target).value)" />
      <select aria-label="Environnement" [value]="store.environnement()"
              (change)="store.filtrer({ environnement: $any($event.target).value })">
        <option value="">Tous les environnements</option>
        @for (e of environnements; track e.valeur) { <option [value]="e.valeur">{{ e.libelle }}</option> }
      </select>
      <select aria-label="Statut" [value]="store.statut()" (change)="store.filtrer({ statut: $any($event.target).value })">
        <option value="">Tous les statuts</option>
        @for (s of statuts; track s.valeur) { <option [value]="s.valeur">{{ s.libelle }}</option> }
      </select>
    </div>

    @if (store.verificationGroupe(); as v) {
      <section class="carte progression" aria-live="polite">
        <div class="progression__texte">
          <strong>
            @if (v.termine) { Test SSH terminé } @else { Test SSH en cours… }
          </strong>
          <span class="texte">{{ v.faits }} / {{ v.total }} testés · {{ v.joignables }} joignable(s) · {{ v.faits - v.joignables }} injoignable(s)</span>
          @if (v.termine) {
            <button type="button" class="bouton bouton--mini" (click)="store.fermerVerification()">Fermer</button>
          }
        </div>
        <div class="progression__piste">
          <span [style.width.%]="v.total ? (v.faits / v.total) * 100 : 0"></span>
        </div>
      </section>
    }

    @if (store.erreur()) { <p class="alerte" role="alert">{{ store.erreur() }}</p> }

    <div class="carte tableau" [attr.aria-busy]="store.chargement()">
      <table>
        <thead>
          <tr>
            <th appTri="nom" [tri]="store.tri()" (triChange)="trier($event)">Serveur</th>
            <th appTri="statut" [tri]="store.tri()" (triChange)="trier($event)">Statut</th>
            <th appTri="environnement" [tri]="store.tri()" (triChange)="trier($event)">Environnement</th>
            <th appTri="groupe" [tri]="store.tri()" (triChange)="trier($event)">Groupe</th>
            <th appTri="systeme" [tri]="store.tri()" (triChange)="trier($event)">Système</th>
            <th>Accès SSH</th>
            <th><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          @for (s of store.elements(); track s.id) {
            <tr>
              <td class="cellule-hote">
                <a [routerLink]="['/serveurs', s.id]" class="mono">{{ s.nom }}</a>
                <small>{{ s.adresse_ip }}:{{ s.port_ssh }}</small>
              </td>
              <td><app-statut [statut]="s.statut" /></td>
              <td><span class="pastille">{{ nomEnv(s.environnement) }}</span></td>
              <td class="mono">{{ s.groupe }}</td>
              <td class="texte">{{ s.systeme }}</td>
              <td>
                <app-acces-ssh [joignable]="s.joignable" [verifieLe]="s.derniere_verification"
                               [enCours]="store.enTest().includes(s.id)" detail />
              </td>
              <td class="col-actions">
                <button type="button" class="bouton bouton--mini" (click)="store.verifier(s)"
                        [disabled]="store.enTest().includes(s.id)" [attr.aria-label]="'Tester le SSH de ' + s.nom">Tester</button>
                @if (auth.estAdmin()) {
                  <button type="button" class="bouton bouton--mini bouton--danger" (click)="supprimer(s)"
                          [attr.aria-label]="'Supprimer ' + s.nom">Supprimer</button>
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="7" class="vide">
              {{ store.chargement() ? 'Chargement…' : 'Aucun serveur ne correspond à ces filtres.' }}
            </td></tr>
          }
        </tbody>
      </table>
    </div>

    @if (store.pages() > 1) {
      <nav class="pagination" aria-label="Pagination">
        <span>Page {{ store.page() }} sur {{ store.pages() }}</span>
        <div>
          <button type="button" class="bouton bouton--petit" [disabled]="store.page() === 1"
                  (click)="store.allerPage(store.page() - 1)">Précédent</button>
          <button type="button" class="bouton bouton--petit" [disabled]="store.page() === store.pages()"
                  (click)="store.allerPage(store.page() + 1)">Suivant</button>
        </div>
      </nav>
    }
  `,
})
export class Serveurs {
  protected readonly auth = inject(AuthService);
  protected readonly store = inject(ServeursStore);
  private readonly confirmation = inject(ConfirmationService);

  protected readonly environnements = ENVIRONNEMENTS;
  protected readonly statuts = STATUTS;

  protected nomEnv(valeur: Environnement): string {
    return libelle(ENVIRONNEMENTS, valeur);
  }

  protected trier(tri: Tri): void {
    this.store.trier(tri);
  }

  protected async testerTout(): Promise<void> {
    const total = this.store.total();
    const accepte = await this.confirmation.demander({
      titre: `Tester ${total} serveur(s) ?`,
      message: "ParcOps tente une connexion TCP sur le port SSH de chaque serveur filtré. Les résultats s'affichent au fur et à mesure.",
      action: 'Lancer le test',
    });
    if (accepte) this.store.verifierGroupe();
  }

  protected async supprimer(serveur: Serveur): Promise<void> {
    const accepte = await this.confirmation.demander({
      titre: `Supprimer ${serveur.nom} ?`,
      message: "Le serveur disparaît du parc et de l'inventaire Ansible. Cette action est définitive.",
      action: 'Supprimer',
      danger: true,
    });
    if (accepte) this.store.supprimer(serveur);
  }

}
