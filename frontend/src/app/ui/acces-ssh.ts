import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';

/** Résultat du dernier test SSH, ou test en cours. */
@Component({
  selector: 'app-acces-ssh',
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (enCours()) {
      <span class="etat etat--en-cours">Test en cours</span>
    } @else {
      @switch (joignable()) {
        @case (true) { <span class="etat etat--ok">Joignable</span> }
        @case (false) { <span class="etat etat--ko">Injoignable</span> }
        @default { <span class="discret">Non testé</span> }
      }
    }
    @if (detail() && verifieLe() && !enCours()) {
      <small class="horodatage">{{ verifieLe() | date: 'dd/MM HH:mm:ss' }}</small>
    }
  `,
})
export class AccesSsh {
  readonly joignable = input<boolean | null>(null);
  readonly verifieLe = input<string | null>(null);
  readonly enCours = input(false);
  /** Affiche l'heure du dernier test sous l'état. */
  readonly detail = input(false, { transform: booleanAttribute });
}
