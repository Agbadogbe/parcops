import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withHooks, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { debounceTime, distinctUntilChanged, finalize, pipe, switchMap, tap } from 'rxjs';
import { messageErreur } from './erreurs';
import { Environnement, Serveur, Statut, Tri } from './models';
import { ServeursService } from './serveurs.service';

export const TAILLE_PAGE = 10;

export interface ProgressionVerification {
  total: number;
  faits: number;
  joignables: number;
  termine: boolean;
}

interface EtatServeurs {
  elements: Serveur[];
  total: number;
  recherche: string;
  environnement: Environnement | '';
  statut: Statut | '';
  page: number;
  tri: Tri;
  chargement: boolean;
  erreur: string;
  /** Serveurs dont un test SSH est en cours (test unitaire ou de groupe). */
  enTest: number[];
  verificationGroupe: ProgressionVerification | null;
}

const etatInitial: EtatServeurs = {
  elements: [],
  total: 0,
  recherche: '',
  environnement: '',
  statut: '',
  page: 1,
  tri: { colonne: 'nom', ordre: 'asc' },
  chargement: false,
  erreur: '',
  enTest: [],
  verificationGroupe: null,
};

/** État de la page Serveurs : filtres, tri, pagination, tests SSH. Fourni au niveau de la page. */
export const ServeursStore = signalStore(
  withState(etatInitial),
  withComputed((store) => ({
    pages: computed(() => Math.max(1, Math.ceil(store.total() / TAILLE_PAGE))),
    filtres: computed(() => ({
      recherche: store.recherche(),
      environnement: store.environnement(),
      statut: store.statut(),
    })),
    filtresActifs: computed(() => [store.recherche(), store.environnement(), store.statut()].filter(Boolean).length),
    verificationEnCours: computed(() => store.verificationGroupe()?.termine === false),
  })),
  withMethods((store, api = inject(ServeursService)) => {
    const remplacer = (serveur: Partial<Serveur> & { id: number }) =>
      patchState(store, {
        elements: store.elements().map((s) => (s.id === serveur.id ? { ...s, ...serveur } : s)),
      });
    const finTest = (id: number) => patchState(store, { enTest: store.enTest().filter((x) => x !== id) });

    const charger = rxMethod<void>(
      pipe(
        tap(() => patchState(store, { chargement: true, erreur: '' })),
        switchMap(() =>
          api
            .lister({
              ...store.filtres(),
              page: store.page(),
              taille: TAILLE_PAGE,
              tri: store.tri().colonne,
              ordre: store.tri().ordre,
            })
            .pipe(
              tap({
                next: (page) => patchState(store, { elements: page.elements, total: page.total }),
                error: (e) => patchState(store, { erreur: messageErreur(e), elements: [], total: 0 }),
              }),
              finalize(() => patchState(store, { chargement: false })),
            ),
        ),
      ),
    );

    return {
      charger,

      /** Saisie de recherche : attend 250 ms de calme avant d'interroger l'API. */
      rechercher: rxMethod<string>(
        pipe(
          debounceTime(250),
          distinctUntilChanged(),
          tap((recherche) => {
            patchState(store, { recherche, page: 1 });
            charger();
          }),
        ),
      ),

      filtrer(filtres: { environnement?: Environnement | ''; statut?: Statut | '' }): void {
        patchState(store, { ...filtres, page: 1 });
        charger();
      },

      trier(tri: Tri): void {
        patchState(store, { tri, page: 1 });
        charger();
      },

      allerPage(page: number): void {
        patchState(store, { page: Math.min(Math.max(1, page), store.pages()) });
        charger();
      },

      verifier(serveur: Serveur): void {
        patchState(store, { enTest: [...store.enTest(), serveur.id] });
        api.verifier(serveur.id).subscribe({
          next: (maj) => {
            remplacer(maj);
            finTest(serveur.id);
          },
          error: (e) => {
            patchState(store, { erreur: messageErreur(e) });
            finTest(serveur.id);
          },
        });
      },

      /** Teste tous les serveurs filtrés ; le tableau se met à jour à chaque résultat reçu. */
      verifierGroupe: rxMethod<void>(
        pipe(
          tap(() =>
            patchState(store, {
              erreur: '',
              enTest: store.elements().map((s) => s.id),
              verificationGroupe: { total: store.total(), faits: 0, joignables: 0, termine: false },
            }),
          ),
          switchMap(() =>
            api.verifierGroupe(store.filtres()).pipe(
              tap({
                next: (evenement) => {
                  const progression = store.verificationGroupe()!;
                  if (evenement.type === 'debut') {
                    patchState(store, { verificationGroupe: { ...progression, total: evenement.total } });
                  } else if (evenement.type === 'resultat') {
                    remplacer({
                      id: evenement.id,
                      joignable: evenement.joignable,
                      derniere_verification: evenement.derniere_verification,
                    });
                    finTest(evenement.id);
                    patchState(store, {
                      verificationGroupe: {
                        ...progression,
                        faits: progression.faits + 1,
                        joignables: progression.joignables + Number(evenement.joignable),
                      },
                    });
                  } else {
                    patchState(store, { verificationGroupe: { ...progression, termine: true }, enTest: [] });
                  }
                },
                error: (e) =>
                  patchState(store, {
                    erreur: messageErreur(e),
                    enTest: [],
                    verificationGroupe: null,
                  }),
              }),
            ),
          ),
        ),
      ),

      fermerVerification(): void {
        patchState(store, { verificationGroupe: null });
      },

      supprimer(serveur: Serveur): void {
        api.supprimer(serveur.id).subscribe({
          next: () => {
            // Revenir à la page précédente si on vient de vider la dernière.
            if (store.elements().length === 1 && store.page() > 1) patchState(store, { page: store.page() - 1 });
            charger();
          },
          error: (e) => patchState(store, { erreur: messageErreur(e) }),
        });
      },
    };
  }),
  withHooks({
    onInit(store) {
      store.charger();
    },
  }),
);
