import { JsonPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';
import { ServeursService } from '../../core/serveurs.service';

interface GroupeInventaire {
  nom: string;
  origine: string;
  hotes: string[];
}

const ENVIRONNEMENTS_CONNUS = ['production', 'preproduction', 'developpement'];

const rang = (o: string) => ['Groupe', 'Environnement', 'Étiquette'].indexOf(o);

function origine(nom: string): string {
  if (nom.startsWith('tag_')) return 'Étiquette';
  if (ENVIRONNEMENTS_CONNUS.includes(nom)) return 'Environnement';
  return 'Groupe';
}

@Component({
  selector: 'app-inventaire',
  imports: [JsonPipe],
  template: `
    <div class="titre-page">
      <div>
        <h1>Inventaire Ansible</h1>
        <p>Ce que reçoit Ansible quand il interroge ParcOps. Un serveur ajouté ici est pilotable tout de suite.</p>
      </div>
      <label class="case">
        <input type="checkbox" [checked]="maintenance()" (change)="maintenance.set(!maintenance())" />
        Inclure les serveurs en maintenance
      </label>
    </div>

<pre class="commande"><span class="discret"># inventaire dynamique : ansible/inventaire/parcops.py</span>
export PARCOPS_URL=http://localhost:8000 PARCOPS_TOKEN=…
ansible-inventory -i inventaire/parcops.py --graph
ansible -i inventaire/parcops.py web -m ping</pre>

    <div class="carte tableau">
      <table>
        <thead><tr><th>Groupe</th><th>Origine</th><th>Hôtes</th></tr></thead>
        <tbody>
          @for (g of groupes(); track g.nom) {
            <tr>
              <td class="mono">{{ g.nom }}</td>
              <td class="texte">{{ g.origine }}</td>
              <td>
                <div class="hotes">
                  @for (h of g.hotes; track h) { <span class="pastille mono">{{ h }}</span> }
                </div>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="3" class="vide">Aucun serveur actif.</td></tr>
          }
        </tbody>
      </table>
    </div>

    <details class="carte">
      <summary>Réponse JSON brute</summary>
      <pre>{{ inventaire() | json }}</pre>
    </details>
  `,
})
export class Inventaire {
  private readonly api = inject(ServeursService);
  protected readonly maintenance = signal(false);
  protected readonly inventaire = toSignal(
    toObservable(this.maintenance).pipe(switchMap((m) => this.api.inventaire(m))),
  );

  protected readonly groupes = computed<GroupeInventaire[]>(() => {
    const inv = this.inventaire() ?? {};
    return Object.entries(inv)
      .filter(([nom]) => nom !== '_meta' && nom !== 'all')
      .map(([nom, contenu]) => ({ nom, origine: origine(nom), hotes: (contenu as { hosts?: string[] }).hosts ?? [] }))
      .sort((a, b) => rang(a.origine) - rang(b.origine) || a.nom.localeCompare(b.nom));
  });
}
