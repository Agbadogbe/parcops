import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { messageErreur } from '../../core/erreurs';
import {
  ENVIRONNEMENTS,
  Environnement,
  InterfaceReseau,
  ROLES_INTERFACE,
  RoleInterface,
  STATUTS,
  Serveur,
  ServeurDonnees,
  Statut,
} from '../../core/models';
import { ServeursService } from '../../core/serveurs.service';
import { AccesSsh } from '../../ui/acces-ssh';
import { StatutServeur } from '../../ui/statut';

const IPV4 = /^((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;
const IPV6 = /^[0-9a-f:]+$/i;

/** Validation côté client alignée sur celle de l'API (l'API reste la référence). */
export function adresseIp(controle: AbstractControl<string>): ValidationErrors | null {
  const v = controle.value?.trim() ?? '';
  if (!v) return null;
  return IPV4.test(v) || (v.includes(':') && IPV6.test(v)) ? null : { adresseIp: true };
}

type LigneInterface = FormGroup<{
  nom: FormControl<string>;
  adresse_ip: FormControl<string>;
  role: FormControl<RoleInterface>;
}>;

/** Sur le FormArray : refuse deux interfaces avec le même nom ou la même IP. */
export const interfacesUniques: ValidatorFn = (controle) => {
  const lignes = (controle as FormArray<LigneInterface>).getRawValue();
  const doublon = (cle: 'nom' | 'adresse_ip') => {
    const valeurs = lignes.map((l) => l[cle].trim().toLowerCase()).filter(Boolean);
    return valeurs.find((v, i) => valeurs.indexOf(v) !== i);
  };
  const nom = doublon('nom');
  if (nom) return { doublon: `Deux interfaces s'appellent « ${nom} ».` };
  const ip = doublon('adresse_ip');
  return ip ? { doublon: `L'adresse ${ip} est utilisée deux fois.` } : null;
};

@Component({
  selector: 'app-serveur-form',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, StatutServeur, AccesSsh],
  template: `
    <div class="titre-page">
      <div>
        <a routerLink="/serveurs" class="fil">← Serveurs</a>
        <h1 [class.mono]="!!id()">{{ id() ? (serveur()?.nom ?? '…') : 'Nouveau serveur' }}</h1>
        @if (serveur(); as s) {
          <div class="meta" style="margin-top: 8px">
            <app-statut [statut]="s.statut" />
            <app-acces-ssh [joignable]="s.joignable" [verifieLe]="s.derniere_verification" />
            <span class="discret">Modifié le {{ s.modifie_le | date: 'dd/MM/yyyy HH:mm' }}</span>
          </div>
        } @else if (!id()) {
          <p>Le serveur apparaîtra dans l'inventaire Ansible dès sa création s'il est actif.</p>
        }
      </div>
    </div>

    <form class="carte" [formGroup]="formulaire" (ngSubmit)="enregistrer()">
      <fieldset [disabled]="!auth.estAdmin()">
        <section class="formulaire-section">
          <div>
            <h2>Identité</h2>
            <p>Le nom d'hôte sert de nom dans l'inventaire Ansible.</p>
          </div>
          <div class="champs">
            <label class="champ"><span>Nom d'hôte</span>
              <input formControlName="nom" class="mono" placeholder="web-prod-03" />
              @if (invalide('nom')) { <small class="aide aide--erreur">Minuscules, chiffres, points et tirets (2 à 63 caractères).</small> }
            </label>
            <label class="champ"><span>Adresse IP</span>
              <input formControlName="adresse_ip" class="mono" placeholder="10.0.1.13" />
              @if (invalide('adresse_ip')) { <small class="aide aide--erreur">Adresse IPv4 ou IPv6 invalide.</small> }
            </label>
            <label class="champ large"><span>Système d'exploitation</span>
              <input formControlName="systeme" placeholder="Ubuntu 24.04" />
              @if (invalide('systeme')) { <small class="aide aide--erreur">Obligatoire.</small> }
            </label>
          </div>
        </section>

        <section class="formulaire-section">
          <div>
            <h2>Classement</h2>
            <p>Groupe, environnement et étiquettes deviennent des groupes d'hôtes Ansible.</p>
          </div>
          <div class="champs">
            <label class="champ"><span>Groupe Ansible</span>
              <input formControlName="groupe" class="mono" placeholder="web" />
              @if (invalide('groupe')) { <small class="aide aide--erreur">Commence par une lettre ; minuscules, chiffres et _.</small> }
            </label>
            <label class="champ"><span>Environnement</span>
              <select formControlName="environnement">
                @for (e of environnements; track e.valeur) { <option [value]="e.valeur">{{ e.libelle }}</option> }
              </select>
            </label>
            <label class="champ"><span>Statut</span>
              <select formControlName="statut">
                @for (s of statuts; track s.valeur) { <option [value]="s.valeur">{{ s.libelle }}</option> }
              </select>
              <small class="aide">Seuls les serveurs actifs sont exposés à Ansible.</small>
            </label>
            <label class="champ"><span>Étiquettes</span>
              <input formControlName="etiquettes" placeholder="nginx, public" />
              <small class="aide">Séparées par des virgules. Groupe <code>tag_nginx</code>, etc.</small>
            </label>
          </div>
        </section>

        <section class="formulaire-section">
          <div>
            <h2>Accès SSH</h2>
            <p>Utilisés par Ansible et par le test de connexion.</p>
          </div>
          <div class="champs">
            <label class="champ"><span>Utilisateur</span>
              <input formControlName="utilisateur_ssh" class="mono" />
            </label>
            <label class="champ"><span>Port</span>
              <input type="number" formControlName="port_ssh" min="1" max="65535" />
              @if (invalide('port_ssh')) { <small class="aide aide--erreur">Entre 1 et 65535.</small> }
            </label>
          </div>
        </section>

        <section class="formulaire-section" formArrayName="interfaces">
          <div>
            <h2>Interfaces réseau</h2>
            <p>Réseaux secondaires (administration, sauvegarde). Transmises à Ansible dans <code>parcops_interfaces</code>.</p>
          </div>
          <div class="interfaces">
            @for (ligne of interfaces.controls; track ligne; let i = $index) {
              <div class="interface" [formGroupName]="i">
                <label class="champ"><span>Nom</span>
                  <input formControlName="nom" class="mono" placeholder="eth1" attr.aria-label="Nom de l’interface {{ i + 1 }}" />
                </label>
                <label class="champ"><span>Adresse IP</span>
                  <input formControlName="adresse_ip" class="mono" placeholder="192.168.10.5" attr.aria-label="Adresse IP de l’interface {{ i + 1 }}" />
                </label>
                <label class="champ"><span>Rôle</span>
                  <select formControlName="role">
                    @for (r of rolesInterface; track r.valeur) { <option [value]="r.valeur">{{ r.libelle }}</option> }
                  </select>
                </label>
                @if (auth.estAdmin()) {
                  <button type="button" class="bouton bouton--petit bouton--danger interface__retirer"
                          (click)="retirerInterface(i)" attr.aria-label="Retirer l’interface {{ i + 1 }}">Retirer</button>
                }
                @if (ligne.invalid && ligne.touched) {
                  <small class="aide aide--erreur interface__erreur">Nom (ex. eth1) et adresse IPv4 ou IPv6 valides requis.</small>
                }
              </div>
            } @empty {
              <p class="discret">Aucune interface secondaire.</p>
            }
            @if (interfaces.errors?.['doublon']; as doublon) {
              <small class="aide aide--erreur">{{ doublon }}</small>
            }
            @if (auth.estAdmin() && interfaces.length < 8) {
              <button type="button" class="bouton bouton--petit" (click)="ajouterInterface()" style="justify-self: start">
                Ajouter une interface
              </button>
            }
          </div>
        </section>

        <section class="formulaire-section">
          <div>
            <h2>Ressources</h2>
            <p>Facultatif.</p>
          </div>
          <div class="champs">
            <label class="champ"><span>vCPU</span>
              <input type="number" formControlName="cpu" min="1" />
            </label>
            <label class="champ"><span>Mémoire (Go)</span>
              <input type="number" formControlName="ram_go" min="1" />
            </label>
            <label class="champ large"><span>Notes</span>
              <textarea formControlName="description" rows="3" placeholder="Rôle du serveur, contact, particularités…"></textarea>
            </label>
          </div>
        </section>
      </fieldset>

      <div class="carte__pied">
        @if (erreur()) {
          <p class="alerte" role="alert">{{ erreur() }}</p>
        } @else if (!auth.estAdmin()) {
          <span class="texte">Lecture seule : seul un administrateur peut modifier un serveur.</span>
        } @else {
          <span class="discret">Les champs sont vérifiés à nouveau par l'API.</span>
        }
        @if (auth.estAdmin()) {
          <div style="display: flex; gap: 8px">
            <a routerLink="/serveurs" class="bouton bouton--petit">Annuler</a>
            <button type="submit" class="bouton bouton--principal bouton--petit" [disabled]="envoi()">
              {{ envoi() ? 'Enregistrement…' : id() ? 'Enregistrer' : 'Créer le serveur' }}
            </button>
          </div>
        }
      </div>
    </form>
  `,
})
export class ServeurForm implements OnInit {
  /** Paramètre de route `:id` (absent en création). */
  readonly idRoute = input<string | undefined>(undefined, { alias: 'id' });
  protected readonly id = computed(() => (this.idRoute() ? Number(this.idRoute()) : null));

  protected readonly auth = inject(AuthService);
  private readonly api = inject(ServeursService);
  private readonly router = inject(Router);

  protected readonly environnements = ENVIRONNEMENTS;
  protected readonly statuts = STATUTS;
  protected readonly serveur = signal<Serveur | null>(null);
  protected readonly erreur = signal('');
  protected readonly envoi = signal(false);

  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly rolesInterface = ROLES_INTERFACE;

  protected readonly formulaire = this.fb.group({
    nom: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(63), Validators.pattern(/^[a-z0-9][a-z0-9.-]*$/)]],
    adresse_ip: ['', [Validators.required, adresseIp]],
    systeme: ['', [Validators.required, Validators.minLength(2)]],
    groupe: ['', [Validators.required, Validators.minLength(2), Validators.pattern(/^[a-z][a-z0-9_]*$/)]],
    environnement: ['developpement' as Environnement],
    statut: ['actif' as Statut],
    utilisateur_ssh: ['deploy', Validators.required],
    port_ssh: [22, [Validators.required, Validators.min(1), Validators.max(65535)]],
    cpu: [null as number | null, Validators.min(1)],
    ram_go: [null as number | null, Validators.min(1)],
    etiquettes: [''],
    interfaces: this.fb.array<LigneInterface>([], interfacesUniques),
    description: [''],
  });

  ngOnInit(): void {
    const id = this.id();
    if (id === null) return;
    this.api.lire(id).subscribe({
      next: (s) => {
        this.serveur.set(s);
        s.interfaces.forEach((i) => this.interfaces.push(this.ligneInterface(i)));
        if (!this.auth.estAdmin()) this.interfaces.disable();
        this.formulaire.patchValue({ ...s, etiquettes: s.etiquettes.join(', '), description: s.description ?? '' });
      },
      error: (e) => this.erreur.set(messageErreur(e)),
    });
  }

  protected get interfaces(): FormArray<LigneInterface> {
    return this.formulaire.controls.interfaces;
  }

  private ligneInterface(valeur?: InterfaceReseau): LigneInterface {
    return this.fb.group({
      nom: [valeur?.nom ?? '', [Validators.required, Validators.pattern(/^[a-z][a-z0-9.@-]{0,14}$/)]],
      adresse_ip: [valeur?.adresse_ip ?? '', [Validators.required, adresseIp]],
      role: [valeur?.role ?? ('administration' as RoleInterface)],
    });
  }

  protected ajouterInterface(): void {
    this.interfaces.push(this.ligneInterface());
  }

  protected retirerInterface(index: number): void {
    this.interfaces.removeAt(index);
    this.interfaces.markAsDirty();
  }

  protected invalide(champ: keyof typeof this.formulaire.controls): boolean {
    const c = this.formulaire.controls[champ];
    return c.invalid && (c.touched || c.dirty);
  }

  protected enregistrer(): void {
    if (this.formulaire.invalid) {
      this.formulaire.markAllAsTouched();
      return;
    }
    const v = this.formulaire.getRawValue();
    const donnees: ServeurDonnees = {
      ...v,
      adresse_ip: v.adresse_ip.trim(),
      description: v.description.trim() || null,
      etiquettes: v.etiquettes.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean),
      interfaces: v.interfaces.map((i) => ({ ...i, nom: i.nom.trim(), adresse_ip: i.adresse_ip.trim() })),
    };
    const id = this.id();
    this.envoi.set(true);
    this.erreur.set('');
    (id === null ? this.api.creer(donnees) : this.api.modifier(id, donnees)).subscribe({
      next: () => this.router.navigateByUrl('/serveurs'),
      error: (e) => {
        this.erreur.set(messageErreur(e));
        this.envoi.set(false);
      },
    });
  }
}
