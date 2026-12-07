import { test, expect } from '@playwright/test';
import { LoginPage, CatalogPage } from './pages';

test.describe('UI · Login, catálogo e favoritos', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).goto();
  });

  test('fluxo feliz: login → abrir manual → favoritar', async ({ page }) => {
    const login = new LoginPage(page);
    const catalog = new CatalogPage(page);

    await login.login();
    await expect(catalog.search()).toBeVisible();

    // abrir o manual do Onix
    await catalog.openManual('Chevrolet Onix');
    await expect(page.getByText(/Chevrolet Onix/).first()).toBeVisible();

    // voltar ao catálogo e favoritar o Ford Ka
    await page.getByText('Catálogo', { exact: true }).click();
    const before = await catalog.favoritesCount();
    await catalog.favoriteButton('Ford Ka').click();
    await expect.poll(() => catalog.favoritesCount()).not.toBe(before);
  });

  test('negativo: login com e-mail inexistente exibe erro e não entra', async ({ page }) => {
    const login = new LoginPage(page);
    await login.login('naoexiste@x.com', 'Teste123');
    await expect(page.getByText(/inválid/i)).toBeVisible();
    await expect(new CatalogPage(page).search()).toHaveCount(0);
  });

  test('[BUG-01] login com senha errada deve ser recusado', { tag: '@known-bug' }, async ({ page }) => {
    // Expõe o BUG-01: o sistema aceita qualquer senha.
    const login = new LoginPage(page);
    await login.login('qa@doutor-ie.com', 'senha-errada');
    await expect(new CatalogPage(page).search()).toHaveCount(0);
  });

  test('borda: busca sem resultado não lista veículos', async ({ page }) => {
    await new LoginPage(page).login();
    const catalog = new CatalogPage(page);
    await catalog.search().fill('zzzxxx');
    await expect(catalog.manualButtons()).toHaveCount(0);
  });

  test('busca por modelo filtra o catálogo', async ({ page }) => {
    await new LoginPage(page).login();
    const catalog = new CatalogPage(page);
    await catalog.search().fill('onix');
    await expect(catalog.manualButtons()).toHaveCount(1);
    await expect(page.getByText('Chevrolet Onix')).toBeVisible();
  });
});
