import { HttpClient, HttpDownloadProgressEvent, HttpEventType, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, filter, map, mergeMap } from 'rxjs';
import { Evenement, EvenementVerification, FiltresServeurs, Page, Serveur, ServeurDonnees, Statistiques } from './models';

@Injectable({ providedIn: 'root' })
export class ServeursService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/serveurs';

  lister(filtres: FiltresServeurs = {}): Observable<Page<Serveur>> {
    return this.http.get<Page<Serveur>>(this.url, { params: versParams(filtres) });
  }

  /**
   * Teste le SSH de tous les serveurs correspondant aux filtres.
   * L'API répond en Server-Sent Events ; chaque événement est émis dès son arrivée.
   * HttpClient (et non EventSource) pour garder l'intercepteur qui ajoute le jeton JWT.
   */
  verifierGroupe(filtres: FiltresServeurs): Observable<EvenementVerification> {
    const lecteur = new LecteurSse();
    return this.http
      .post(`${this.url}/verifications`, null, {
        params: versParams({ ...filtres, page: undefined, taille: undefined, tri: undefined, ordre: undefined }),
        observe: 'events',
        responseType: 'text',
        reportProgress: true,
      })
      .pipe(
        filter((e) => e.type === HttpEventType.DownloadProgress || e.type === HttpEventType.Response),
        map((e) =>
          e.type === HttpEventType.Response ? (e.body ?? '') : ((e as HttpDownloadProgressEvent).partialText ?? ''),
        ),
        mergeMap((texte) => lecteur.lire(texte)),
      );
  }

  lire(id: number): Observable<Serveur> {
    return this.http.get<Serveur>(`${this.url}/${id}`);
  }

  creer(donnees: ServeurDonnees): Observable<Serveur> {
    return this.http.post<Serveur>(this.url, donnees);
  }

  modifier(id: number, donnees: Partial<ServeurDonnees>): Observable<Serveur> {
    return this.http.patch<Serveur>(`${this.url}/${id}`, donnees);
  }

  supprimer(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  verifier(id: number): Observable<Serveur> {
    return this.http.post<Serveur>(`${this.url}/${id}/verifier`, {});
  }

  statistiques(): Observable<Statistiques> {
    return this.http.get<Statistiques>('/api/statistiques');
  }

  journal(limite = 15): Observable<Evenement[]> {
    return this.http.get<Evenement[]>('/api/journal', { params: { limite } });
  }

  inventaire(inclureMaintenance: boolean): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>('/api/inventaire/ansible', {
      params: { inclure_maintenance: inclureMaintenance },
    });
  }
}

function versParams(filtres: FiltresServeurs): HttpParams {
  let params = new HttpParams();
  for (const [cle, valeur] of Object.entries(filtres)) {
    if (valeur !== undefined && valeur !== null && valeur !== '') {
      params = params.set(cle, String(valeur));
    }
  }
  return params;
}

/** Découpe un flux text/event-stream reçu par morceaux en événements complets. */
export class LecteurSse {
  private consomme = 0;

  /** `texte` est tout ce qui a été reçu jusqu'ici ; seuls les nouveaux événements complets sont renvoyés. */
  lire(texte: string): EvenementVerification[] {
    const evenements: EvenementVerification[] = [];
    let fin: number;
    while ((fin = texte.indexOf('\n\n', this.consomme)) !== -1) {
      const bloc = texte.slice(this.consomme, fin);
      this.consomme = fin + 2;
      let type = 'message';
      let donnees = '';
      for (const ligne of bloc.split('\n')) {
        if (ligne.startsWith('event: ')) type = ligne.slice(7);
        else if (ligne.startsWith('data: ')) donnees += ligne.slice(6);
      }
      if (donnees) evenements.push({ type, ...JSON.parse(donnees) } as EvenementVerification);
    }
    return evenements;
  }
}
