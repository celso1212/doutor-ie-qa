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
    await rev.fill({ mileage: '45000', date: '2024-05-10', type: 'Preventiva' });
    await rev.complete().click();
    await expect(rev.items()).toHaveCount(1);
    await expect(rev.items().first().getByTestId('revision-status')).toHaveText('Concluída');
    await expect(rev.items().first()).toContainText('10/05/2024 · 45000 km');
    await expect(rev.items().first().getByTestId('revision-item-type')).toHaveText('Preventiva');
  });

  test('RN06: rascunho incompleto pode ser salvo', async ({ page }) => {
    const rev = new RevisionPage(page);
    await rev.fill({ mileage: '100' });
    await rev.saveDraft().click();
    await expect(rev.items()).toHaveCount(1);
    await expect(rev.items().first().getByTestId('revision-status')).toHaveText('Rascunho');
  });

  test('RN01/RN02/RN03: concluir sem preencher nada é bloqueado', async ({ page }) => {
    const rev = new RevisionPage(page);
    await rev.complete().click();
    await expect(rev.error()).toContainText('Quilometragem é obrigatória');
    await expect(rev.error()).toContainText('Data é obrigatória');
    await expect(rev.error()).toContainText('Tipo de revisão é obrigatório');
    await expect(rev.items()).toHaveCount(0);
  });

  test('[BUG-02] RN02: não deve concluir revisão com data futura', { tag: '@known-bug' }, async ({ page }) => {
    // Expõe o BUG-02: a UI aceita 12/01/3500 e salva como Concluída.
    const rev = new RevisionPage(page);
    await rev.fill({ mileage: '12', date: '3500-01-12', type: 'Corretiva' });
    await rev.complete().click();
    await expect(rev.error()).toBeVisible();
    await expect(rev.items()).toHaveCount(0);
  });

  test('[BUG-02] RN02: não deve concluir revisão com data de amanhã', { tag: '@known-bug' }, async ({ page }) => {
    // Expõe o BUG-02 no limite: amanhã já é futuro.
    const rev = new RevisionPage(page);
    await rev.fill({ mileage: '12', date: isoDate(1), type: 'Corretiva' });
    await rev.complete().click();
    await expect(rev.error()).toBeVisible();
    await expect(rev.items()).toHaveCount(0);
  });
});
