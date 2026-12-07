import { test, expect } from '@playwright/test';
import { LoginPage, CatalogPage, RevisionPage } from './pages';
import { isoDate } from '../support/data';

test.describe('UI · Módulo de revisões', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).goto();
    await new LoginPage(page).login();
    await new CatalogPage(page).openManual('Chevrolet Onix');
    await new RevisionPage(page).openFromManual();
  });

  test('fluxo feliz: preencher e concluir revisão aparece no histórico como Concluída', async ({ page }) => {
    const rev = new RevisionPage(page);
    await rev.mileage().fill('45000');
    await rev.date().fill('2024-05-10');
    await rev.type().selectOption({ label: 'Preventiva' });
    await rev.complete().click();
    await expect(page.getByText('Concluída').first()).toBeVisible();
    await expect(page.getByText('45000 km').or(page.getByText('45.000 km')).first()).toBeVisible();
  });

  test('RN06: rascunho incompleto pode ser salvo', async ({ page }) => {
    const rev = new RevisionPage(page);
    await rev.mileage().fill('100');
    await rev.saveDraft().click();
    await expect(page.getByText(/rascunho/i).first()).toBeVisible();
  });

  test('RN01/RN03: concluir sem preencher nada é bloqueado', async ({ page }) => {
    const rev = new RevisionPage(page);
    const before = await page.getByText('Concluída').count();
    await rev.complete().click();
    await expect(page.getByText('Concluída')).toHaveCount(before);
  });

  test('[BUG-02] RN02: não deve concluir revisão com data futura', { tag: '@known-bug' }, async ({ page }) => {
    // Expõe o BUG-02: a UI aceita 12/01/3500 e salva como Concluída.
    const rev = new RevisionPage(page);
    await rev.mileage().fill('12');
    await rev.date().fill('3500-01-12');
    await rev.type().selectOption({ label: 'Corretiva' });
    await rev.complete().click();
    await expect(page.getByText('12/01/3500')).toHaveCount(0);
  });

  test('[BUG-02] RN02: não deve concluir revisão com data de amanhã', { tag: '@known-bug' }, async ({ page }) => {
    const rev = new RevisionPage(page);
    await rev.mileage().fill('12');
    await rev.date().fill(isoDate(1));
    await rev.type().selectOption({ label: 'Corretiva' });
    await rev.complete().click();
    const [y, m, d] = isoDate(1).split('-');
    await expect(page.getByText(`${d}/${m}/${y}`)).toHaveCount(0);
  });
});
