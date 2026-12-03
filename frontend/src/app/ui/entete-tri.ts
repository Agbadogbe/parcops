import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { ColonneTri, Tri } from '../core/models';

/**
 * En-tête de colonne triable : <th appTri="nom" [(tri)]="tri">Nom</th>.
 * Un clic trie par cette colonne ; un second clic inverse l'ordre.
 */
@Component({
  selector: 'th[appTri]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.aria-sort]': 'ariaSort()' },
  template: `
    <button type="button" class="tri" (click)="basculer()" [class.tri--actif]="actif()">
      <ng-content />
      <span class="tri__fleche" aria-hidden="true">{{ actif() ? (tri().ordre === 'asc' ? '↑' : '↓') : '↕' }}</span>
    </button>
  `,
})
export class EnteteTri {
  readonly colonne = input.required<ColonneTri>({ alias: 'appTri' });
  readonly tri = model.required<Tri>();

  protected readonly actif = computed(() => this.tri().colonne === this.colonne());
  protected readonly ariaSort = computed(() =>
    this.actif() ? (this.tri().ordre === 'asc' ? 'ascending' : 'descending') : 'none',
  );

  protected basculer(): void {
    const ordre = this.actif() && this.tri().ordre === 'asc' ? 'desc' : 'asc';
    this.tri.set({ colonne: this.colonne(), ordre });
  }
}
