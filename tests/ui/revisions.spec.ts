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

  // ---------- RN01 · Quilometragem ----------
  test('RN01: quilometragem decimal é bloqueada', async ({ page }) => {
    const rev = new RevisionPage(page);
    await rev.fill({ mileage: '1.5', date: '2024-05-10', type: 'Preventiva' });
    await rev.complete().click();
    await expect(rev.error()).toHaveText('Quilometragem deve ser um número inteiro');
    await expect(rev.items()).toHaveCount(0);
  });

  for (const km of ['-1', '1000000']) {
    test(`[BUG-18] RN01: quilometragem ${km} é bloqueada`, { tag: '@known-bug' }, async ({ page }) => {
      // Expõe o BUG-18: a tela conclui a revisão com km fora de 0–999999.
      const rev = new RevisionPage(page);
      await rev.fill({ mileage: km, date: '2024-05-10', type: 'Preventiva' });
      await rev.complete().click();
      await expect(rev.error()).toBeVisible();
      await expect(rev.items()).toHaveCount(0);
    });
  }

  // ---------- RN03 · Tipo ----------
  test('RN03: tipo "Inspeção" é aceito', async ({ page }) => {
    const rev = new RevisionPage(page);
    await rev.fill({ mileage: '1000', date: '2024-05-10', type: 'Inspeção' });
    await rev.complete().click();
    await expect(rev.items().first().getByTestId('revision-item-type')).toHaveText('Inspeção');
  });

  // ---------- RN04 · Troca de óleo ----------
  test('RN04: troca de óleo completa é aceita', async ({ page }) => {
    const rev = new RevisionPage(page);
    await rev.fill({ mileage: '1000', date: '2024-05-10', type: 'Preventiva', oil: { type: '5W-30', quantity: '3.5' } });
    await rev.complete().click();
    await expect(rev.items()).toHaveCount(1);
    await expect(rev.items().first()).toContainText('5W-30');
  });

  for (const qtd of ['0', '11']) {
    test(`RN04: quantidade de óleo ${qtd} é bloqueada`, async ({ page }) => {
      const rev = new RevisionPage(page);
      await rev.fill({ mileage: '1000', date: '2024-05-10', type: 'Preventiva', oil: { type: '5W-30', quantity: qtd } });
      await rev.complete().click();
      await expect(rev.error()).toHaveText('Quantidade de óleo deve ser maior que 0 e menor ou igual a 10');
      await expect(rev.items()).toHaveCount(0);
    });
  }

  test('[BUG-20] RN04: troca de óleo marcada sem tipo e sem quantidade é bloqueada', { tag: '@known-bug' }, async ({ page }) => {
    // Expõe o BUG-20: a tela conclui e o histórico mostra "Óleo: não informado · — L".
    const rev = new RevisionPage(page);
    await rev.fill({ mileage: '1000', date: '2024-05-10', type: 'Preventiva', oil: { type: '', quantity: '' } });
    await rev.complete().click();
    await expect(rev.error()).toBeVisible();
    await expect(rev.items()).toHaveCount(0);
  });

  // ---------- RN05 · Observações ----------
  test('RN05: 300 caracteres são aceitos e exibidos inteiros no histórico', async ({ page }) => {
    const rev = new RevisionPage(page);
    const texto = 'o'.repeat(299) + 'X';
    await rev.fill({ mileage: '1000', date: '2024-05-10', type: 'Preventiva', notes: texto });
    await rev.complete().click();
    await expect(rev.items().first()).toContainText(texto);
  });

  test('[BUG-21] RN05: 301 caracteres geram validação, sem truncar', { tag: '@known-bug' }, async ({ page }) => {
    // Expõe o BUG-21: a tela salva sem aviso e o texto é cortado em 300.
    const rev = new RevisionPage(page);
    await rev.fill({ mileage: '1000', date: '2024-05-10', type: 'Preventiva', notes: 'a'.repeat(301) });
    await rev.complete().click();
    await expect(rev.error()).toBeVisible();
    await expect(rev.items()).toHaveCount(0);
  });

  // ---------- RN06 · Estados e histórico ----------
  test('RN06: rascunho pode ser editado e depois concluído', async ({ page }) => {
    const rev = new RevisionPage(page);
    await rev.fill({ mileage: '100' });
    await rev.saveDraft().click();
    await expect(rev.items().first().getByTestId('revision-status')).toHaveText('Rascunho');

    await rev.items().first().getByTestId('edit-review').click();
    await expect(rev.mode()).toContainText('Editando revisão #');
    await rev.fill({ mileage: '150', date: '2024-05-10', type: 'Corretiva' });
    await rev.complete().click();

    await expect(rev.items()).toHaveCount(1);
    await expect(rev.items().first().getByTestId('revision-status')).toHaveText('Concluída');
    await expect(rev.items().first()).toContainText('10/05/2024 · 150 km');
  });

  test('[BUG-22] RN06: revisão concluída não pode ser editada', { tag: '@known-bug' }, async ({ page }) => {
    // Expõe o BUG-22: "Editar" numa Concluída permite trocar o km e salvar.
    const rev = new RevisionPage(page);
    await rev.fill({ mileage: '50000', date: '2024-05-10', type: 'Preventiva' });
    await rev.submit(rev.complete());
    await expect(rev.items().first().getByTestId('revision-status')).toHaveText('Concluída');
    await expect(rev.items().first()).toContainText('50000 km');

    // O app correto pode esconder o "Editar" ou recusar a gravação; os dois casos são aceitos.
    const editar = rev.items().first().getByTestId('edit-review');
    if (await editar.isVisible()) {
      await editar.click();
      await expect(rev.mileage()).toHaveValue('50000');
      await rev.fill({ mileage: '123' });
      await rev.submit(rev.complete());
    }
    await expect(rev.items().first()).toContainText('50000 km');
  });

  test('[BUG-23] RN06: revisão concluída não pode voltar a rascunho', { tag: '@known-bug' }, async ({ page }) => {
    // Expõe o BUG-23: "Editar" + "Salvar rascunho" numa Concluída muda o status para Rascunho.
    const rev = new RevisionPage(page);
    await rev.fill({ mileage: '50000', date: '2024-05-10', type: 'Preventiva' });
    await rev.submit(rev.complete());
    await expect(rev.items().first().getByTestId('revision-status')).toHaveText('Concluída');

    const editar = rev.items().first().getByTestId('edit-review');
    if (await editar.isVisible()) {
      await editar.click();
      await expect(rev.mileage()).toHaveValue('50000');
      await rev.submit(rev.saveDraft());
    }
    await expect(rev.items().first().getByTestId('revision-status')).toHaveText('Concluída');
  });

  test('[BUG-24] RN06: histórico exibe primeiro a revisão de data mais recente', { tag: '@known-bug' }, async ({ page }) => {
    // Expõe o BUG-24: o histórico segue a ordem de cadastro, não a data da revisão.
    const rev = new RevisionPage(page);
    for (const [km, date] of [['1', '2024-03-01'], ['2', '2023-01-01'], ['3', '2024-06-01']]) {
      await rev.fill({ mileage: km, date, type: 'Preventiva' });
      await rev.complete().click();
      await expect(rev.items()).toHaveCount(Number(km));
    }
    const datas = (await rev.items().locator('p').allTextContents()).map((t) => t.split(' · ')[0].trim());
    expect(datas).toEqual(['01/06/2024', '01/03/2024', '01/01/2023']);
  });
});
