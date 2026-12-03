import { expect, test } from '@playwright/test';
import { ADMIN, LECTEUR, nettoyer, seConnecter } from './outils';

test.beforeAll(async ({ request }) => nettoyer(request));
test.afterAll(async ({ request }) => nettoyer(request));

test.describe('Connexion', () => {
  test('refuse un mauvais mot de passe, puis renvoie vers la page demandée', async ({ page }) => {
    await page.goto('/inventaire');
    await expect(page).toHaveURL(/\/connexion\?retour=%2Finventaire/);

    await page.getByLabel('Email').fill(ADMIN.email);
    await page.getByLabel('Mot de passe').fill('mauvais');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page.getByRole('alert')).toHaveText('Email ou mot de passe incorrect');

    await page.getByLabel('Mot de passe').fill(ADMIN.motDePasse);
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page.getByRole('heading', { name: 'Inventaire Ansible' })).toBeVisible();
  });
});

test.describe('Administrateur', () => {
  test.beforeEach(async ({ page }) => seConnecter(page, ADMIN));

  test('crée un serveur avec une interface, le retrouve dans Ansible, puis le supprime', async ({ page }) => {
    const nom = `e2e-${Date.now()}`;

    await page.getByRole('link', { name: 'Serveurs', exact: true }).click();
    await page.getByRole('link', { name: 'Ajouter un serveur' }).click();
    await page.getByLabel("Nom d'hôte").fill(nom);
    await page.getByLabel('Adresse IP', { exact: true }).fill('10.42.0.7');
    await page.getByLabel("Système d'exploitation").fill('Debian 12');
    await page.getByLabel('Groupe Ansible').fill('e2e');
    await page.getByLabel('Étiquettes').fill('playwright');

    await page.getByRole('button', { name: 'Ajouter une interface' }).click();
    await page.getByLabel('Nom de l’interface 1').fill('eth1');
    await page.getByLabel('Adresse IP de l’interface 1').fill('999.1.1.1');
    await page.getByRole('button', { name: 'Créer le serveur' }).click();
    await expect(page.getByText('Nom (ex. eth1) et adresse IPv4 ou IPv6 valides requis.')).toBeVisible();
    await page.getByLabel('Adresse IP de l’interface 1').fill('192.168.42.7');
    await page.getByRole('button', { name: 'Créer le serveur' }).click();

    await expect(page).toHaveURL(/\/serveurs$/);
    await page.getByRole('searchbox', { name: 'Rechercher' }).fill(nom);
    const ligne = page.getByRole('row').filter({ hasText: nom });
    await expect(ligne).toContainText('10.42.0.7:22');
    await expect(ligne).toContainText('Actif');

    // Le serveur apparaît aussitôt dans l'inventaire Ansible, avec son interface.
    await page.getByRole('link', { name: 'Inventaire Ansible' }).click();
    await expect(page.getByRole('row').filter({ hasText: 'tag_playwright' })).toContainText(nom);
    await page.getByText('Réponse JSON brute').click();
    await expect(page.locator('details pre')).toContainText('192.168.42.7');

    await page.getByRole('link', { name: 'Serveurs', exact: true }).click();
    await page.getByRole('searchbox', { name: 'Rechercher' }).fill(nom);
    await page.getByRole('button', { name: `Supprimer ${nom}` }).click();
    const dialogue = page.getByRole('dialog');
    await expect(dialogue).toContainText(`Supprimer ${nom} ?`);
    await dialogue.getByRole('button', { name: 'Supprimer' }).click();
    await expect(page.getByText('Aucun serveur ne correspond à ces filtres.')).toBeVisible();
  });

  test('trie le tableau en cliquant sur les en-têtes', async ({ page }) => {
    await page.goto('/serveurs');
    const entete = page.getByRole('columnheader', { name: 'Serveur' });
    await expect(entete).toHaveAttribute('aria-sort', 'ascending');
    const premierNom = page.locator('tbody tr').first().locator('.cellule-hote a');
    const avant = await premierNom.textContent();

    await entete.getByRole('button').click();
    await expect(entete).toHaveAttribute('aria-sort', 'descending');
    await expect(premierNom).not.toHaveText(avant ?? '');
    const noms = await page.locator('tbody .cellule-hote a').allTextContents();
    expect(noms).toEqual([...noms].sort().reverse());
  });

  test('teste le SSH de plusieurs serveurs et affiche les résultats en direct', async ({ page }) => {
    await page.goto('/serveurs');
    await page.getByRole('searchbox', { name: 'Rechercher' }).fill('web-prod');
    await expect(page.getByText('2 serveur(s) correspondant aux filtres')).toBeVisible();

    await page.getByRole('button', { name: 'Tester les 2 serveurs' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Lancer le test' }).click();

    await expect(page.getByText('Test SSH en cours…')).toBeVisible();
    await expect(page.getByText('Test SSH terminé')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/2 \/ 2 testés/)).toBeVisible();
    // Les adresses de démonstration sont fictives : les deux serveurs sont injoignables.
    await expect(page.locator('tbody').getByText('Injoignable')).toHaveCount(2);
  });
});

test.describe('Lecteur', () => {
  test.beforeEach(async ({ page }) => seConnecter(page, LECTEUR));

  test('consulte sans pouvoir modifier', async ({ page }) => {
    await page.getByRole('link', { name: 'Serveurs', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Serveurs' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ajouter un serveur' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Supprimer/ })).toHaveCount(0);

    await page.getByRole('searchbox', { name: 'Rechercher' }).fill('web-prod-01');
    await page.getByRole('link', { name: 'web-prod-01' }).click();
    await expect(page.getByLabel("Nom d'hôte")).toBeDisabled();
    await expect(page.getByText('Lecture seule')).toBeVisible();

    await page.goto('/serveurs/nouveau');
    await expect(page).toHaveURL(/\/serveurs$/);
  });
});
