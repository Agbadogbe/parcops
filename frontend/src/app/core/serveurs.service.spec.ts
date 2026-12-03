import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ServeursService } from './serveurs.service';

describe('ServeursService', () => {
  it("n'envoie que les filtres renseignés", () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    TestBed.inject(ServeursService)
      .lister({ recherche: 'web', environnement: '', statut: 'actif', page: 2, taille: 10 })
      .subscribe();
    const requete = http.expectOne((r) => r.url === '/api/serveurs');
    expect(requete.request.params.toString()).toBe('recherche=web&statut=actif&page=2&taille=10');
    requete.flush({ total: 0, elements: [] });
    http.verify();
  });
});
