import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { EvenementVerification, FiltresServeurs, Serveur } from './models';
import { ServeursStore } from './serveurs.store';
import { LecteurSse, ServeursService } from './serveurs.service';

const serveur = (id: number, nom: string): Serveur => ({ id, nom, joignable: null }) as Serveur;

describe('ServeursStore', () => {
  let api: {
    lister: ReturnType<typeof vi.fn>;
    verifierGroupe: ReturnType<typeof vi.fn>;
    supprimer: ReturnType<typeof vi.fn>;
  };
  let flux: Subject<EvenementVerification>;

  beforeEach(() => {
    flux = new Subject();
    api = {
      lister: vi.fn(() => of({ total: 2, elements: [serveur(1, 'web-01'), serveur(2, 'web-02')] })),
      verifierGroupe: vi.fn(() => flux),
      supprimer: vi.fn(() => of(undefined)),
    };
    TestBed.configureTestingModule({ providers: [ServeursStore, { provide: ServeursService, useValue: api }] });
  });

  it('charge la première page au démarrage, triée par nom', () => {
    const store = TestBed.inject(ServeursStore);
    expect(store.elements().length).toBe(2);
    expect(api.lister).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, taille: 10, tri: 'nom', ordre: 'asc' }),
    );
  });

  it('revient en page 1 quand on filtre ou qu’on trie', () => {
    const store = TestBed.inject(ServeursStore);
    api.lister.mockReturnValue(of({ total: 35, elements: [serveur(1, 'web-01')] }));
    store.charger();
    expect(store.pages()).toBe(4);
    store.allerPage(9); // borné à la dernière page
    expect(store.page()).toBe(4);
    store.allerPage(3);
    expect(store.page()).toBe(3);

    store.filtrer({ environnement: 'production' });
    expect(store.page()).toBe(1);
    expect(store.filtresActifs()).toBe(1);

    store.allerPage(2);
    store.trier({ colonne: 'groupe', ordre: 'desc' });
    const dernierAppel = api.lister.mock.calls.at(-1)![0] as FiltresServeurs;
    expect(dernierAppel).toMatchObject({ environnement: 'production', page: 1, tri: 'groupe', ordre: 'desc' });
  });

  it('met à jour chaque ligne au fil des résultats du test de groupe', () => {
    const store = TestBed.inject(ServeursStore);
    store.verifierGroupe();
    expect(store.enTest()).toEqual([1, 2]);
    expect(store.verificationEnCours()).toBe(true);

    flux.next({ type: 'debut', total: 2 });
    flux.next({ type: 'resultat', id: 2, nom: 'web-02', joignable: false, duree_ms: 2000, derniere_verification: 'x' });
    expect(store.elements()[1].joignable).toBe(false);
    expect(store.enTest()).toEqual([1]);
    expect(store.verificationGroupe()).toMatchObject({ faits: 1, joignables: 0, termine: false });

    flux.next({ type: 'resultat', id: 1, nom: 'web-01', joignable: true, duree_ms: 3, derniere_verification: 'x' });
    flux.next({ type: 'fin', total: 2, joignables: 1 });
    expect(store.verificationGroupe()).toEqual({ total: 2, faits: 2, joignables: 1, termine: true });
    expect(store.enTest()).toEqual([]);
  });
});

describe('LecteurSse', () => {
  it('ne renvoie que les événements complets, une seule fois', () => {
    const lecteur = new LecteurSse();
    const debut = 'event: debut\ndata: {"total": 2}\n\nevent: resultat\ndata: {"id": 1, "jo';
    expect(lecteur.lire(debut)).toEqual([{ type: 'debut', total: 2 }]);

    const suite = debut + 'ignable": true}\n\n';
    expect(lecteur.lire(suite)).toEqual([{ type: 'resultat', id: 1, joignable: true }]);
    expect(lecteur.lire(suite)).toEqual([]);
  });
});
