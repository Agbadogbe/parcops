import { Serveur } from '../../core/models';
import { aSurveiller } from './tableau';

const serveur = (nom: string, statut: Serveur['statut'], joignable: boolean | null) =>
  ({ id: nom.length, nom, statut, joignable }) as Serveur;

describe('aSurveiller', () => {
  it("garde les serveurs à problème, les injoignables d'abord", () => {
    const liste = [
      serveur('ok-01', 'actif', true),
      serveur('vieux-01', 'hors_service', null),
      serveur('cache-01', 'maintenance', null),
      serveur('web-01', 'actif', false),
      serveur('neuf-01', 'actif', null),
    ];
    expect(aSurveiller(liste).map((s) => s.nom)).toEqual(['web-01', 'cache-01', 'vieux-01']);
  });
});
