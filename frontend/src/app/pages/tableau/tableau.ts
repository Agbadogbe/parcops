import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { ENVIRONNEMENTS, Serveur, libelle } from '../../core/models';
import { ServeursService } from '../../core/serveurs.service';
import { AccesSsh } from '../../ui/acces-ssh';
import { StatutServeur } from '../../ui/statut';

interface Part {
  cle: string;
  libelle: string;
  valeur: number;
  pourcent: number;
}

/** Serveurs qui demandent une action : injoignables, en maintenance ou hors service. */
export function aSurveiller(serveurs: Serveur[]): Serveur[] {
  const poids = (s: Serveur) => (s.joignable === false ? 0 : s.statut === 'maintenance' ? 1 : 2);
  return serveurs
    .filter((s) => s.joignable === false || s.statut !== 'actif')
    .sort((a, b) => poids(a) - poids(b) || a.nom.localeCompare(b.nom));
}

@Component({
  selector: 'app-tableau',
  imports: [RouterLink, DatePipe, StatutServeur, AccesSsh],
  template: `
    <div class="titre-page">
      <div>
        <h1>Vue d'ensemble</h1>
        <p>État du parc et dernières modifications.</p>
      </div>
      <a routerLink="/serveurs" class="bouton bouton--petit">Tous les serveurs</a>
    </div>

    @if (stats(); as s) {
      <section class="carte resume" aria-label="Résumé">
        <div><span class="etiquette">Serveurs</span><strong>{{ s.total }}</strong></div>
        <div><span class="etiquette">Actifs</span><strong>{{ s.par_statut['actif'] ?? 0 }}</strong></div>
        <div><span class="etiquette">Maintenance</span><strong>{{ s.par_statut['maintenance'] ?? 0 }}</strong></div>
        <div><span class="etiquette">SSH injoignable</span><strong>{{ s.injoignables }}</strong></div>
      </section>
    }

    <div class="deux-colonnes">
      <div class="pile">
        <section class="carte">
          <div class="carte__tete">
            <h2>À surveiller</h2>
            <span class="discret">{{ surveiller().length }} serveur(s)</span>
          </div>
          @if (surveiller().length) {
            <div class="tableau">
              <table>
                <thead><tr><th>Serveur</th><th>Statut</th><th>SSH</th><th>Environnement</th></tr></thead>
                <tbody>
                  @for (s of surveiller(); track s.id) {
                    <tr>
                      <td class="cellule-hote">
                        <a [routerLink]="['/serveurs', s.id]" class="mono">{{ s.nom }}</a>
                        <small>{{ s.adresse_ip }}</small>
                      </td>
                      <td><app-statut [statut]="s.statut" /></td>
                      <td><app-acces-ssh [joignable]="s.joignable" [verifieLe]="s.derniere_verification" /></td>
                      <td class="texte">{{ nomEnv(s.environnement) }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <p class="vide">Rien à signaler : tous les serveurs sont actifs et joignables.</p>
          }
        </section>

        <section class="carte">
          <div class="carte__tete"><h2>Répartition</h2></div>
          <div class="carte__corps">
            <span class="etiquette">Par environnement</span>
            <div class="repartition" style="margin-top: 12px" role="img" [attr.aria-label]="resumeEnvironnements()">
              @for (p of environnements(); track p.cle) {
                <span [style.width.%]="p.pourcent"></span>
              }
            </div>
            <div class="legende">
              @for (p of environnements(); track p.cle) {
                <span>{{ p.libelle }} <span class="discret">{{ p.valeur }}</span></span>
              }
            </div>

            <div class="comptes">
              <div>
                <span class="etiquette">Groupes Ansible</span>
                <dl>
                  @for (p of groupes(); track p.cle) {
                    <dt class="mono">{{ p.cle }}</dt><dd>{{ p.valeur }}</dd>
                  }
                </dl>
              </div>
              <div>
                <span class="etiquette">Systèmes</span>
                <dl>
                  @for (p of systemes(); track p.cle) {
                    <dt>{{ p.cle }}</dt><dd>{{ p.valeur }}</dd>
                  }
                </dl>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section class="carte">
        <div class="carte__tete"><h2>Activité</h2></div>
        <ul class="activite">
          @for (e of journal(); track e.id) {
            <li>
              <span><span class="mono">{{ e.cible }}</span> · {{ e.action }}</span>
              <time>{{ e.date | date: 'dd/MM HH:mm' }} · {{ e.auteur }}</time>
            </li>
          } @empty {
            <li class="discret">Aucune modification pour l'instant.</li>
          }
        </ul>
      </section>
    </div>
  `,
})
export class Tableau {
  private readonly api = inject(ServeursService);
  protected readonly stats = toSignal(this.api.statistiques());
  protected readonly journal = toSignal(this.api.journal(12), { initialValue: [] });
  protected readonly surveiller = toSignal(
    this.api.lister({ taille: 100 }).pipe(map((page) => aSurveiller(page.elements))),
    { initialValue: [] },
  );

  private parts(compte: Record<string, number> | undefined, nommer: (c: string) => string = (c) => c): Part[] {
    const entrees = Object.entries(compte ?? {});
    const total = entrees.reduce((somme, [, v]) => somme + v, 0) || 1;
    return entrees.map(([cle, valeur]) => ({ cle, libelle: nommer(cle), valeur, pourcent: (valeur / total) * 100 }));
  }

  protected readonly environnements = computed(() =>
    this.parts(this.stats()?.par_environnement, (c) => libelle(ENVIRONNEMENTS, c)),
  );
  protected readonly groupes = computed(() => this.parts(this.stats()?.par_groupe));
  protected readonly systemes = computed(() => this.parts(this.stats()?.par_systeme));
  protected readonly resumeEnvironnements = computed(() =>
    this.environnements().map((p) => `${p.libelle} : ${p.valeur}`).join(', '),
  );

  protected nomEnv(valeur: string): string {
    return libelle(ENVIRONNEMENTS, valeur);
  }
}
