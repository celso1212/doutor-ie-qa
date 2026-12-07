import { test, expect } from '@playwright/test';
import { LoginPage, CatalogPage, FavoritesPage } from './pages';

test.describe('UI · Favoritos', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).goto();
    await new LoginPage(page).login();
  });

  test('veículos favoritados aparecem em "Meus favoritos"', async ({ page }) => {
    const catalog = new CatalogPage(page);
    const favorites = new FavoritesPage(page);
    await catalog.favoriteButton('Chevrolet Onix').click();
    await catalog.favoriteButton('Fiat Argo').click();
    await expect(catalog.favoritesBadge()).toHaveText('2');

    await catalog.navFavorites().click();
    await expect(favorites.cards().getByTestId('vehicle-title')).toHaveText(['Chevrolet Onix', 'Fiat Argo']);
    await expect(favorites.empty()).toBeHidden();
  });

  test('remover pela tela de favoritos esvazia a lista', async ({ page }) => {
    const catalog = new CatalogPage(page);
    const favorites = new FavoritesPage(page);
    await catalog.favoriteButton('Chevrolet Onix').click();
    await catalog.navFavorites().click();
    await favorites.removeButton('Chevrolet Onix').click();
    await expect(favorites.cards()).toHaveCount(0);
    await expect(favorites.empty()).toHaveText('Você ainda não favoritou nenhum veículo.');
  });

  test('[BUG-14] contador do menu diminui ao remover pela tela de favoritos', { tag: '@known-bug' }, async ({ page }) => {
    // Expõe o BUG-14: a lista fica vazia, mas o badge continua em 2.
    const catalog = new CatalogPage(page);
    const favorites = new FavoritesPage(page);
    await catalog.favoriteButton('Chevrolet Onix').click();
    await catalog.favoriteButton('Chevrolet Cruze').click();
    await expect(catalog.favoritesBadge()).toHaveText('2');

    await catalog.navFavorites().click();
    await favorites.removeButton('Chevrolet Onix').click();
    await favorites.removeButton('Chevrolet Cruze').click();
    await expect(favorites.cards()).toHaveCount(0);
    await expect(catalog.favoritesBadge()).toHaveText('0');
  });

  test('[BUG-14] contador do menu diminui ao desfavoritar pela estrela do catálogo', { tag: '@known-bug' }, async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.favoriteButton('Ford Ka').click();
    await expect(catalog.favoritesBadge()).toHaveText('1');
    await catalog.favoriteButton('Ford Ka').click();
    await expect(catalog.favoriteButton('Ford Ka')).toHaveText('☆');
    await expect(catalog.favoritesBadge()).toHaveText('0');
  });

  test('[BUG-14] contador nunca passa do total de veículos favoritados', { tag: '@known-bug' }, async ({ page }) => {
    // Expõe o BUG-14: favoritar os 8, desfavoritar os 8 e favoritar de novo deixa o badge em 16.
    const catalog = new CatalogPage(page);
    const stars = catalog.cards().getByTestId('favorite-btn');
    await expect(stars).toHaveCount(8);
    for (let ciclo = 0; ciclo < 3; ciclo++) {
      for (let i = 0; i < 8; i++) await stars.nth(i).click();
    }
    await expect(stars.filter({ hasText: '★' })).toHaveCount(8);
    await expect(catalog.favoritesBadge()).toHaveText('8');
  });
});
