import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { ServeurForm, adresseIp, interfacesUniques } from './serveur-form';

describe('adresseIp', () => {
  it.each(['10.0.0.1', '192.168.1.254', '2001:db8::10'])('accepte %s', (ip) => {
    expect(adresseIp(new FormControl(ip, { nonNullable: true }))).toBeNull();
  });

  it.each(['256.1.1.1', '10.0.0', 'serveur.local', '1.2.3.4.5'])('refuse %s', (ip) => {
    expect(adresseIp(new FormControl(ip, { nonNullable: true }))).toEqual({ adresseIp: true });
  });
});

describe('interfacesUniques', () => {
  const ligne = (nom: string, adresse_ip: string) =>
    new FormGroup({ nom: new FormControl(nom, { nonNullable: true }), adresse_ip: new FormControl(adresse_ip, { nonNullable: true }) });

  it('accepte des interfaces distinctes', () => {
    expect(interfacesUniques(new FormArray([ligne('eth1', '10.0.0.1'), ligne('eth2', '10.0.0.2')]))).toBeNull();
  });

  it('signale un nom en double', () => {
    expect(interfacesUniques(new FormArray([ligne('eth1', '10.0.0.1'), ligne('ETH1 ', '10.0.0.2')]))).toEqual({
      doublon: "Deux interfaces s'appellent « eth1 ».",
    });
  });

  it('signale une adresse en double', () => {
    expect(interfacesUniques(new FormArray([ligne('eth1', '10.0.0.1'), ligne('eth2', '10.0.0.1')]))).toEqual({
      doublon: "L'adresse 10.0.0.1 est utilisée deux fois.",
    });
  });
});

describe('ServeurForm', () => {
  beforeEach(() => {
    localStorage.setItem(
      'parcops.session',
      JSON.stringify({ jeton: 'j', utilisateur: { id: 1, email: 'a@b.fr', nom: 'A', role: 'admin' } }),
    );
    TestBed.configureTestingModule({
      imports: [ServeurForm],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  afterEach(() => localStorage.clear());

  it("n'envoie rien tant que le formulaire est invalide", async () => {
    const fixture = TestBed.createComponent(ServeurForm);
    await fixture.whenStable();
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    TestBed.inject(HttpTestingController).expectNone('/api/serveurs');
    expect(fixture.nativeElement.querySelectorAll('.aide--erreur').length).toBeGreaterThan(0);
  });

  it('crée un serveur avec les étiquettes nettoyées', async () => {
    expect(TestBed.inject(AuthService).estAdmin()).toBe(true);
    const navigation = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ServeurForm);
    await fixture.whenStable();
    const composant = fixture.componentInstance as unknown as { formulaire: ServeurForm['formulaire'] };
    composant.formulaire.patchValue({
      nom: 'api-prod-01',
      adresse_ip: ' 10.0.3.10 ',
      systeme: 'Ubuntu 24.04',
      groupe: 'api',
      etiquettes: 'Python, , public ',
    });

    // Ajout de deux interfaces via les boutons du FormArray, puis retrait de la seconde.
    const boutonAjouter = () =>
      [...fixture.nativeElement.querySelectorAll('button')].find((b: HTMLButtonElement) =>
        b.textContent?.includes('Ajouter une interface'),
      ) as HTMLButtonElement;
    boutonAjouter().click();
    boutonAjouter().click();
    await fixture.whenStable();
    const interfaces = composant.formulaire.controls.interfaces;
    expect(interfaces.length).toBe(2);
    interfaces.at(0).setValue({ nom: 'eth1', adresse_ip: '192.168.10.5', role: 'administration' });
    (fixture.nativeElement.querySelector('[aria-label="Retirer l’interface 2"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));

    const requete = TestBed.inject(HttpTestingController).expectOne('/api/serveurs');
    expect(requete.request.method).toBe('POST');
    expect(requete.request.body.interfaces).toEqual([{ nom: 'eth1', adresse_ip: '192.168.10.5', role: 'administration' }]);
    expect(requete.request.body).toMatchObject({
      adresse_ip: '10.0.3.10',
      etiquettes: ['python', 'public'],
      description: null,
      port_ssh: 22,
    });
    requete.flush({});
    expect(navigation).toHaveBeenCalledWith('/serveurs');
  });
});
