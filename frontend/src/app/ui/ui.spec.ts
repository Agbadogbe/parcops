import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Tri } from '../core/models';
import { Confirmation, ConfirmationService } from './confirmation';
import { EnteteTri } from './entete-tri';
import { StatutServeur } from './statut';

@Component({
  imports: [EnteteTri, StatutServeur],
  template: `
    <table><thead><tr>
      <th appTri="nom" [(tri)]="tri">Nom</th>
      <th appTri="groupe" [(tri)]="tri">Groupe</th>
    </tr></thead></table>
    <app-statut statut="maintenance" />
  `,
})
class Hote {
  readonly tri = signal<Tri>({ colonne: 'nom', ordre: 'asc' });
}

describe('EnteteTri', () => {
  it('inverse l’ordre sur la colonne active, repart en croissant sur une autre', async () => {
    const fixture = TestBed.createComponent(Hote);
    await fixture.whenStable();
    const [nom, groupe] = fixture.nativeElement.querySelectorAll('th') as NodeListOf<HTMLElement>;
    expect(nom.getAttribute('aria-sort')).toBe('ascending');

    nom.querySelector('button')!.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.tri()).toEqual({ colonne: 'nom', ordre: 'desc' });
    expect(nom.getAttribute('aria-sort')).toBe('descending');

    groupe.querySelector('button')!.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.tri()).toEqual({ colonne: 'groupe', ordre: 'asc' });
    expect(nom.getAttribute('aria-sort')).toBe('none');
  });

  it('affiche le libellé du statut', async () => {
    const fixture = TestBed.createComponent(Hote);
    await fixture.whenStable();
    const statut = fixture.nativeElement.querySelector('app-statut span') as HTMLElement;
    expect(statut.textContent).toBe('Maintenance');
    expect(statut.className).toContain('etat--maintenance');
  });
});

describe('Confirmation', () => {
  beforeEach(() => {
    // jsdom ne gère pas encore <dialog>.
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.open = false;
    };
  });

  it('ouvre la boîte de dialogue et renvoie le choix', async () => {
    const fixture = TestBed.createComponent(Confirmation);
    const service = TestBed.inject(ConfirmationService);
    const reponse = service.demander({ titre: 'Supprimer web-01 ?', message: 'Définitif.', action: 'Supprimer', danger: true });
    await fixture.whenStable();

    const dialogue = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    expect(dialogue.open).toBe(true);
    expect(dialogue.textContent).toContain('Supprimer web-01 ?');
    const boutons = dialogue.querySelectorAll('button');
    expect(boutons[1].className).toContain('bouton--rouge');

    boutons[1].click();
    await expect(reponse).resolves.toBe(true);
    await fixture.whenStable();
    expect(dialogue.open).toBe(false);
  });

  it('une nouvelle demande annule la précédente', async () => {
    const service = TestBed.inject(ConfirmationService);
    const premiere = service.demander({ titre: 'A', message: '', action: 'OK' });
    service.demander({ titre: 'B', message: '', action: 'OK' });
    await expect(premiere).resolves.toBe(false);
  });
});
