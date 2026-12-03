import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injectable,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';

export interface DemandeConfirmation {
  titre: string;
  message: string;
  action: string;
  danger?: boolean;
}

interface DemandeEnCours extends DemandeConfirmation {
  repondre: (accepte: boolean) => void;
}

/** Remplace window.confirm() par une boîte de dialogue au style de l'application. */
@Injectable({ providedIn: 'root' })
export class ConfirmationService {
  readonly demande = signal<DemandeEnCours | null>(null);

  demander(demande: DemandeConfirmation): Promise<boolean> {
    this.demande()?.repondre(false);
    return new Promise((resolve) => {
      this.demande.set({
        ...demande,
        repondre: (accepte) => {
          this.demande.set(null);
          resolve(accepte);
        },
      });
    });
  }
}

/** À placer une seule fois, dans la coque de l'application. */
@Component({
  selector: 'app-confirmation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #boite class="dialogue" (cancel)="repondre(false, $event)" aria-labelledby="dialogue-titre">
      @if (service.demande(); as d) {
        <div class="dialogue__corps">
          <h2 id="dialogue-titre">{{ d.titre }}</h2>
          <p class="texte">{{ d.message }}</p>
        </div>
        <div class="dialogue__pied">
          <button type="button" class="bouton bouton--petit" (click)="repondre(false)">Annuler</button>
          <button type="button" class="bouton bouton--petit" [class.bouton--principal]="!d.danger"
                  [class.bouton--rouge]="d.danger" (click)="repondre(true)">{{ d.action }}</button>
        </div>
      }
    </dialog>
  `,
})
export class Confirmation {
  protected readonly service = inject(ConfirmationService);
  private readonly boite = viewChild.required<ElementRef<HTMLDialogElement>>('boite');

  constructor() {
    effect(() => {
      const dialogue = this.boite().nativeElement;
      if (this.service.demande() && !dialogue.open) dialogue.showModal();
      if (!this.service.demande() && dialogue.open) dialogue.close();
    });
  }

  protected repondre(accepte: boolean, evenement?: Event): void {
    evenement?.preventDefault();
    this.service.demande()?.repondre(accepte);
  }
}
