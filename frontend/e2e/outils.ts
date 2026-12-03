import { APIRequestContext, Page, expect } from '@playwright/test';

export const ADMIN = { email: 'admin@parcops.local', motDePasse: 'admin1234' };
export const LECTEUR = { email: 'lecteur@parcops.local', motDePasse: 'lecteur1234' };

export async function seConnecter(page: Page, compte: { email: string; motDePasse: string }): Promise<void> {
  await page.goto('/connexion');
  await page.getByLabel('Email').fill(compte.email);
  await page.getByLabel('Mot de passe').fill(compte.motDePasse);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('heading', { name: "Vue d'ensemble" })).toBeVisible();
}

/** Supprime par l'API les serveurs créés par les tests (préfixe e2e-), même après un échec. */
export async function nettoyer(request: APIRequestContext): Promise<void> {
  const connexion = await request.post('/api/auth/connexion', {
    form: { username: ADMIN.email, password: ADMIN.motDePasse },
  });
  const { access_token } = await connexion.json();
  const headers = { Authorization: `Bearer ${access_token}` };
  const page = await (await request.get('/api/serveurs?recherche=e2e-&taille=100', { headers })).json();
  for (const serveur of page.elements as { id: number; nom: string }[]) {
    if (serveur.nom.startsWith('e2e-')) await request.delete(`/api/serveurs/${serveur.id}`, { headers });
  }
}
