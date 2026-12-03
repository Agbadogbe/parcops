// Captures d'écran du README, prises sur une pile Docker fraîchement démarrée.
//   WEB_PORT=8090 API_PORT=8010 docker compose -p parcops-captures up -d --build --wait
//   CAPTURES_URL=http://localhost:8090 npm run captures
import { chromium } from '@playwright/test';

const ADRESSE = process.env.CAPTURES_URL ?? 'http://localhost:8090';
const SORTIE = new URL('../../docs/captures/', import.meta.url).pathname;

const navigateur = await chromium.launch();
const contexte = await navigateur.newContext({
  baseURL: ADRESSE,
  viewport: { width: 1360, height: 860 },
  deviceScaleFactor: 2,
  locale: 'fr-FR',
  timezoneId: 'Europe/Paris',
});
const page = await contexte.newPage();
const api = contexte.request;

// Connexion par l'interface : le jeton est rangé dans le localStorage par l'application.
await page.goto('/connexion');
await page.getByLabel('Email').fill('admin@parcops.local');
await page.getByLabel('Mot de passe').fill('admin1234');
await page.getByRole('button', { name: 'Se connecter' }).click();
await page.getByRole('heading', { name: "Vue d'ensemble" }).waitFor();
const jeton = await page.evaluate(() => JSON.parse(localStorage.getItem('parcops.session')).jeton);
const entetes = { Authorization: `Bearer ${jeton}` };

// Un peu d'activité réaliste avant les captures.
const cree = await api.post('/api/serveurs', {
  headers: entetes,
  data: {
    nom: 'api-prod-01',
    adresse_ip: '10.0.3.10',
    systeme: 'Ubuntu 24.04',
    environnement: 'production',
    groupe: 'api',
    etiquettes: ['python', 'public'],
    cpu: 4,
    ram_go: 8,
    description: 'API FastAPI derrière Nginx.',
    interfaces: [
      { nom: 'eth1', adresse_ip: '192.168.10.10', role: 'administration' },
      { nom: 'eth2', adresse_ip: '172.16.0.10', role: 'sauvegarde' },
    ],
  },
});
const serveur = await cree.json();

// Les IP de démonstration sont fictives. Ce serveur-ci est l'API ParcOps elle-même, joignable depuis son conteneur :
// il montre un résultat positif, qui arrive aussitôt, pendant que les autres tests attendent encore.
await api.post('/api/serveurs', {
  headers: entetes,
  data: {
    nom: 'parcops-local',
    adresse_ip: '127.0.0.1',
    port_ssh: 8000,
    systeme: 'Debian 12',
    environnement: 'developpement',
    groupe: 'outils',
    etiquettes: ['demo'],
    description: "L'API ParcOps elle-même : seul serveur réellement joignable de la démo.",
  },
});
const verification = await api.post('/api/serveurs/verifications?environnement=developpement', { headers: entetes });
await verification.text(); // attend la fin du flux

const capturer = (nom) => page.screenshot({ path: `${SORTIE}${nom}.png` });

// 1. Vue d'ensemble
await page.goto('/tableau-de-bord');
await page.getByText('À surveiller').waitFor();
await page.waitForLoadState('networkidle');
await capturer('vue-ensemble');

// 2. Liste des serveurs pendant un test SSH de groupe
await page.goto('/serveurs');
await page.getByLabel('Environnement').selectOption('developpement');
await page.getByText('3 serveur(s) correspondant aux filtres').waitFor();
await page.getByRole('button', { name: /^Tester les/ }).click();
await page.getByRole('dialog').getByRole('button', { name: 'Lancer le test' }).click();
await page.getByText('Test SSH en cours…').waitFor();
await page.getByText(/1 joignable\(s\)/).waitFor(); // le premier résultat est arrivé, les autres sont en cours
await capturer('serveurs-test-ssh');
await page.getByText('Test SSH terminé').waitFor({ timeout: 15000 });

// 3. Fiche serveur : sections du formulaire et interfaces réseau (FormArray)
await page.goto(`/serveurs/${serveur.id}`);
await page.getByRole('heading', { name: 'Interfaces réseau' }).waitFor();
await page.evaluate(() => {
  const titre = [...document.querySelectorAll('h2')].find((h) => h.textContent === 'Classement');
  window.scrollTo(0, titre.getBoundingClientRect().top + window.scrollY - 140);
});
await capturer('fiche-serveur');

// 4. Inventaire Ansible
await page.goto('/inventaire');
await page.getByRole('row').filter({ hasText: 'tag_postgresql' }).waitFor();
await capturer('inventaire-ansible');

await navigateur.close();
console.log(`Captures enregistrées dans ${SORTIE}`);
