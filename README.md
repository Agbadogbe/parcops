# ParcOps

Application de gestion d'un parc de serveurs : on y déclare les serveurs (IP, système, environnement, groupe, étiquettes), on suit leur état et on teste leur accès SSH. **Ansible lit ce parc en direct** grâce à un inventaire dynamique écrit en Python, et ParcOps lui-même se déploie sur un serveur Linux avec Ansible.

| Partie | Technologies | Dossier |
| --- | --- | --- |
| Front | Angular 22 : composants standalone et réutilisables (`input()`, `model()`, OnPush), signals, état géré avec **NgRx SignalStore**, formulaires réactifs typés avec `FormArray`, flux temps réel (SSE) via HttpClient, lazy loading, guards et intercepteur fonctionnels. Tests Vitest et **Playwright**. Système visuel documenté dans [`DESIGN.md`](frontend/DESIGN.md) | [`frontend/`](frontend) |
| API | Python 3.13, FastAPI, SQLModel (SQLAlchemy + Pydantic), JWT, bcrypt, pytest, ruff | [`backend/`](backend) |
| Base de données | PostgreSQL 17 (SQLite pour les tests) | `docker-compose.yml` |
| Automatisation | Ansible : 3 rôles, Ansible Vault, inventaire dynamique Python, ansible-lint (profil production) | [`ansible/`](ansible) |
| Livraison | Docker multi-étapes, Nginx, Docker Compose, GitHub Actions | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) |

## Aperçu

![Vue d'ensemble : résumé du parc, serveurs à surveiller et activité](docs/captures/vue-ensemble.png)

| Test SSH de groupe, résultats reçus en direct | Fiche serveur et interfaces réseau (`FormArray`) |
| --- | --- |
| ![Liste filtrée pendant un test SSH : un serveur déjà joignable, deux encore en cours](docs/captures/serveurs-test-ssh.png) | ![Formulaire en sections avec deux interfaces réseau](docs/captures/fiche-serveur.png) |

![Inventaire Ansible généré à partir du parc](docs/captures/inventaire-ansible.png)

Les adresses de démonstration sont fictives, donc injoignables ; `parcops-local` pointe vers l'API elle-même pour montrer un test réussi. Les captures se régénèrent avec `npm run captures` (voir [`frontend/scripts/captures.mjs`](frontend/scripts/captures.mjs)).

## Architecture

```mermaid
flowchart LR
  navigateur[Navigateur] -->|:8080| nginx[Nginx<br/>front Angular]
  nginx -->|/api| api[API FastAPI]
  api --> db[(PostgreSQL)]
  ansible[Ansible] -->|inventaire/parcops.py<br/>GET /api/inventaire/ansible| api
  ansible -->|SSH| parc[Serveurs du parc]
  ansible -->|playbooks/deploiement.yml| hote[Serveur qui héberge ParcOps]
```

## Fonctionnalités

- **Connexion JWT** avec deux rôles : `admin` (lecture et écriture) et `lecteur` (lecture seule), appliqués côté API et côté Angular (guards).
- **Serveurs** : liste paginée et triable par colonne, recherche (nom, IP, système), filtres par environnement et statut, création et modification avec validation (IPv4/IPv6, noms compatibles DNS et Ansible), suppression confirmée dans une boîte de dialogue.
- **Interfaces réseau** : chaque serveur peut déclarer jusqu'à 8 interfaces secondaires (administration, service, sauvegarde), saisies dans un `FormArray` et transmises à Ansible dans `parcops_interfaces`.
- **Test SSH** : l'API ouvre une connexion TCP vers le port SSH d'un serveur et enregistre s'il est joignable.
- **Test SSH de groupe en temps réel** : `POST /api/serveurs/verifications` teste en parallèle tous les serveurs filtrés et renvoie chaque résultat dès qu'il arrive (Server-Sent Events). Le tableau Angular se met à jour ligne par ligne, avec une barre de progression.
- **Vue d'ensemble** : résumé du parc, liste des serveurs à surveiller (injoignables, en maintenance, hors service), répartition par environnement, groupe et système, journal des dernières actions.
- **Inventaire Ansible** : `GET /api/inventaire/ansible` renvoie le parc au format JSON d'Ansible. Chaque groupe, environnement et étiquette devient un groupe d'hôtes (`web`, `production`, `tag_postgresql`…). Les serveurs en maintenance ou hors service sont exclus par défaut.
- Documentation OpenAPI générée : http://localhost:8000/api/docs

## Démarrage rapide (Docker)

Prérequis : Docker avec Compose.

```bash
cp .env.example .env
docker compose up -d --build
```

- Application : http://localhost:8080
- Documentation de l'API : http://localhost:8000/api/docs
- Comptes de démo : `admin@parcops.local` / `admin1234` et `lecteur@parcops.local` / `lecteur1234`

Neuf serveurs fictifs sont créés au premier démarrage (`DONNEES_DEMO=1`).

## Développement local

API (Python 3.12 ou plus récent) :

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/fastapi dev app/main.py        # http://localhost:8000, base SQLite locale
```

Front (Node 22 ou plus récent) :

```bash
cd frontend
npm install
npm start                                 # http://localhost:4200, /api relayé vers :8000
```

## Tests et qualité

```bash
cd backend && .venv/bin/pytest -q && .venv/bin/ruff check .   # 48 tests
cd frontend && npx ng test --watch=false                        # 29 tests unitaires
cd frontend && npx playwright install chromium && npm run e2e  # 5 parcours, pile Docker démarrée
cd ansible && ansible-lint                                      # profil production
```

Les tests Playwright parcourent l'application réelle (Nginx, Angular, FastAPI, PostgreSQL) : connexion, création d'un serveur avec une interface puis vérification dans l'inventaire Ansible, tri, test SSH de groupe en direct, droits du compte lecteur.

La CI GitHub Actions lance l'API, le front et Ansible en parallèle, construit les images Docker, puis démarre la pile complète pour les tests Playwright.

## Ansible

```text
ansible/
├── ansible.cfg
├── requirements.yml              # collections community.docker et community.general
├── inventaire/
│   ├── hosts.example.yml         # le serveur qui héberge ParcOps
│   └── parcops.py                # inventaire dynamique : lit le parc dans l'API
├── group_vars/parcops/
│   ├── main.yml                  # variables du déploiement
│   └── vault.example.yml         # modèle des secrets à chiffrer avec ansible-vault
├── playbooks/
│   ├── deploiement.yml           # commun + docker + parcops
│   └── etat-du-parc.yml          # relevé des serveurs déclarés dans ParcOps
└── roles/
    ├── commun/                   # paquets, utilisateur deploy, SSH sans mot de passe, pare-feu UFW
    ├── docker/                   # Docker Engine et Compose depuis le dépôt officiel
    └── parcops/                  # code source, .env depuis Vault, docker compose, contrôle de santé
```

### Déployer ParcOps sur un serveur Ubuntu ou Debian

```bash
cd ansible
ansible-galaxy collection install -r requirements.yml
cp inventaire/hosts.example.yml inventaire/hosts.yml           # mettre l'IP du serveur
cp group_vars/parcops/vault.example.yml group_vars/parcops/vault.yml
ansible-vault encrypt group_vars/parcops/vault.yml             # après avoir changé les secrets
ansible-playbook playbooks/deploiement.yml --ask-vault-pass
```

Le playbook récupère le code depuis `parcops_depot_url` (ce dépôt, dans `group_vars/parcops/main.yml`). Il est idempotent : relancé sans changement, il ne reconstruit pas les images.

### Piloter le parc avec l'inventaire dynamique

```bash
export PARCOPS_URL=http://localhost:8000
export PARCOPS_TOKEN=jeton-inventaire-a-changer               # INVENTAIRE_TOKEN du .env
ansible-inventory -i inventaire/parcops.py --graph
ansible -i inventaire/parcops.py web -m ping
ansible-playbook -i inventaire/parcops.py playbooks/etat-du-parc.yml --limit production
```

Un serveur ajouté dans l'interface apparaît immédiatement dans Ansible, sans fichier d'inventaire à mettre à jour.

## Structure

```text
.
├── backend/          # API FastAPI : app/ (routes, modèles, sécurité), tests/
├── frontend/         # Angular : src/app/core (services, store, guards, intercepteur),
│                     #   src/app/ui (composants réutilisables), src/app/pages, e2e/ (Playwright)
├── ansible/          # rôles, playbooks, inventaire dynamique
├── docker-compose.yml
├── .env.example
└── .github/workflows/ci.yml
```
