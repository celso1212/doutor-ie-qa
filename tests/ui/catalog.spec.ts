import { test, expect } from '@playwright/test';
import { LoginPage, CatalogPage, ManualPage } from './pages';

test.describe('UI · Login, catálogo e favoritos', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).goto();
  });

  test('fluxo feliz: login → abrir manual → favoritar', async ({ page }) => {
    const login = new LoginPage(page);
    const catalog = new CatalogPage(page);

    await login.login();
    await expect(catalog.cards()).toHaveCount(8);

    // abrir o manual do Onix
    await catalog.openManual('Chevrolet Onix');
    await expect(new ManualPage(page).startReview()).toBeVisible();

    // voltar ao catálogo e favoritar o Ford Ka
    await catalog.navCatalog().click();
    await expect(catalog.favoritesBadge()).toHaveText('0');
    await catalog.favoriteButton('Ford Ka').click();
    await expect(catalog.favoriteButton('Ford Ka')).toHaveText('★');
    await expect(catalog.favoritesBadge()).toHaveText('1');
  });

  test('negativo: login com e-mail inexistente exibe erro e não entra', async ({ page }) => {
    const login = new LoginPage(page);
    await login.login('naoexiste@x.com', 'Teste123');
    await expect(login.error()).toHaveText('E-mail ou senha inválidos.');
    await expect(new CatalogPage(page).view()).toBeHidden();
  });

  test('[BUG-01] login com senha errada deve ser recusado', { tag: '@known-bug' }, async ({ page }) => {
    // Expõe o BUG-01: o sistema aceita qualquer senha.
    const login = new LoginPage(page);
    await login.login('qa@doutor-ie.com', 'senha-errada');
    await expect(login.error()).toHaveText('E-mail ou senha inválidos.');
    await expect(new CatalogPage(page).view()).toBeHidden();
  });

  test('borda: busca sem resultado não lista veículos', async ({ page }) => {
    await new LoginPage(page).login();
    const catalog = new CatalogPage(page);
    await catalog.search().fill('zzzxxx');
    await expect(catalog.cards()).toHaveCount(0);
    await expect(catalog.emptyState()).toHaveText('Nenhum veículo encontrado.');
  });

  test('busca por modelo filtra o catálogo', async ({ page }) => {
    await new LoginPage(page).login();
    const catalog = new CatalogPage(page);
    await catalog.search().fill('Onix');
    await expect(catalog.titles()).toHaveText(['Chevrolet Onix']);
  });

  test('busca por marca lista todos os modelos da marca', async ({ page }) => {
    await new LoginPage(page).login();
    const catalog = new CatalogPage(page);
    await catalog.search().fill('Chevrolet');
    await expect(catalog.titles()).toHaveText(['Chevrolet Onix', 'Chevrolet Cruze']);
  });

  test('ordenação por ano: o primeiro clique ordena do mais novo para o mais antigo', async ({ page }) => {
    await new LoginPage(page).login();
    const catalog = new CatalogPage(page);
    await catalog.sortByYear().click();
    await expect(catalog.sortByYear()).toHaveText('Ano ↓');
    const years = await catalog.years();
    expect(years).toEqual([...years].sort((a, b) => b - a));
  });

  test('[BUG-13] ordenação por ano: o segundo clique ordena do mais antigo para o mais novo', { tag: '@known-bug' }, async ({ page }) => {
    // Expõe o BUG-13: a seta alterna (↓/↑), mas a lista continua sempre decrescente.
    await new LoginPage(page).login();
    const catalog = new CatalogPage(page);
    await catalog.sortByYear().click();
    await catalog.sortByYear().click();
    await expect(catalog.sortByYear()).toHaveText('Ano ↑');
    const years = await catalog.years();
    expect(years).toEqual([...years].sort((a, b) => a - b));
  });

  test('[BUG-17] busca deve ignorar maiúsculas/minúsculas', { tag: '@known-bug' }, async ({ page }) => {
    // Expõe o BUG-17: "Onix" encontra o veículo, mas "onix" e "ONIX" não.
    await new LoginPage(page).login();
    const catalog = new CatalogPage(page);
    for (const termo of ['onix', 'ONIX']) {
      await catalog.search().fill(termo);
      await expect(catalog.titles(), `busca por "${termo}"`).toHaveText(['Chevrolet Onix']);
    }
  });
});
