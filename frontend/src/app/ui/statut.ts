import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { STATUTS, Statut, libelle } from '../core/models';

/** Statut d'exploitation : point coloré + libellé. */
@Component({
  selector: 'app-statut',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [class]="'etat etat--' + statut()">{{ texte() }}</span>`,
})
export class StatutServeur {
  readonly statut = input.required<Statut>();
  protected readonly texte = computed(() => libelle(STATUTS, this.statut()));
}
