import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { authGuard, adminGuard } from './auth.guard';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';
import { Jeton } from './models';

const reponseConnexion = (role: 'admin' | 'lecteur'): Jeton => ({
  access_token: 'jeton-123',
  token_type: 'bearer',
  utilisateur: { id: 1, email: 'a@b.fr', nom: 'A', role },
});

describe('Authentification', () => {
  let http: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => http.verify());

  function seConnecter(role: 'admin' | 'lecteur' = 'admin'): void {
    auth.connexion('a@b.fr', 'secret').subscribe();
    const requete = http.expectOne('/api/auth/connexion');
    expect(requete.request.body.toString()).toBe('username=a@b.fr&password=secret');
    requete.flush(reponseConnexion(role));
  }

  it('enregistre la session après connexion', () => {
    seConnecter('lecteur');
    expect(auth.connecte()).toBe(true);
    expect(auth.estAdmin()).toBe(false);
    expect(JSON.parse(localStorage.getItem('parcops.session')!).jeton).toBe('jeton-123');
  });

  it("ajoute le jeton aux appels de l'API seulement", () => {
    seConnecter();
    const client = TestBed.inject(HttpClient);
    client.get('/api/serveurs').subscribe();
    client.get('https://exemple.org/autre').subscribe();
    expect(http.expectOne('/api/serveurs').request.headers.get('Authorization')).toBe('Bearer jeton-123');
    expect(http.expectOne('https://exemple.org/autre').request.headers.has('Authorization')).toBe(false);
  });

  it('se déconnecte quand l’API répond 401', () => {
    seConnecter();
    const navigation = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    TestBed.inject(HttpClient).get('/api/serveurs').subscribe({ error: () => undefined });
    http.expectOne('/api/serveurs').flush({ detail: 'expiré' }, { status: 401, statusText: 'Unauthorized' });
    expect(auth.connecte()).toBe(false);
    expect(navigation).toHaveBeenCalledWith('/connexion');
  });

  describe('gardes', () => {
    const lancer = (garde: typeof authGuard, url = '/serveurs') =>
      TestBed.runInInjectionContext(() =>
        garde({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
      );

    it('redirige un visiteur vers la connexion en gardant la page demandée', () => {
      const resultat = lancer(authGuard) as UrlTree;
      expect(resultat.toString()).toBe('/connexion?retour=%2Fserveurs');
    });

    it('laisse passer un utilisateur connecté', () => {
      seConnecter('lecteur');
      expect(lancer(authGuard)).toBe(true);
    });

    it("bloque les pages d'administration pour un lecteur", () => {
      seConnecter('lecteur');
      expect((lancer(adminGuard) as UrlTree).toString()).toBe('/serveurs');
    });

    it('autorise un administrateur', () => {
      seConnecter('admin');
      expect(lancer(adminGuard)).toBe(true);
    });
  });
});
