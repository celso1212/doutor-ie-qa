import { test, expect } from '@playwright/test';
import { sessionHeaders, postRevision, createCompleted, createDraft, isClientError } from '../support/api';
import { validRevision, isoDate } from '../support/data';

/**
 * RN01–RN06 do módulo de revisões, pela API.
 * Técnicas: valores-limite, particionamento de equivalência e transição de estados.
 * Cada teste altera UM campo de um payload válido. Falhas aqui = desvios a registrar
 * no RELATORIO-DE-BUGS.md.
 */
const h = sessionHeaders();
const S300 = 'a'.repeat(300);
const S301 = 'a'.repeat(301);

async function expectAccepted(request: any, overrides: Record<string, unknown>) {
  const res = await postRevision(request, h, validRevision(overrides));
  expect(res.status(), await res.text()).toBe(201);
  return res.json();
}
async function expectRejected(request: any, overrides: Record<string, unknown>) {
  const res = await postRevision(request, h, validRevision(overrides));
  expect(isClientError(res.status()), `esperado 4xx, veio ${res.status()}: ${await res.text()}`).toBe(true);
  expect(await res.json()).toHaveProperty('errors');
}

test.describe('Base', () => {
  test('revisão concluída válida é criada (201) e aparece no histórico', async ({ request }) => {
    const created = await expectAccepted(request, {});
    expect(created).toMatchObject({ status: 'completed', vehicleId: 1 });
    const list = await (await request.get('vehicles/1/revisions', { headers: h })).json();
    expect(list.data.map((r: { id: number }) => r.id)).toContain(created.id);
  });
});

test.describe('RN01 · Quilometragem (0–999999, inteiro, obrigatória)', () => {
  for (const v of [0, 1, 999998, 999999]) {
    test(`aceita mileage=${v}`, async ({ request }) => { await expectAccepted(request, { mileage: v }); });
  }
  for (const v of [-1, 1000000, 1.5, 'abc', null, '', true]) {
    test(`rejeita mileage=${JSON.stringify(v)}`, async ({ request }) => { await expectRejected(request, { mileage: v }); });
  }
  test('rejeita mileage ausente', async ({ request }) => {
    const { mileage, ...rest } = validRevision();
    const res = await postRevision(request, h, rest);
    expect(isClientError(res.status())).toBe(true);
  });
});

test.describe('RN02 · Data (obrigatória, nunca no futuro)', () => {
  test('aceita data de hoje', async ({ request }) => { await expectAccepted(request, { date: isoDate(0) }); });
  test('aceita data de ontem', async ({ request }) => { await expectAccepted(request, { date: isoDate(-1) }); });
  test('[BUG-02] rejeita data de amanhã', { tag: '@known-bug' }, async ({ request }) => {
    await expectRejected(request, { date: isoDate(1) });
  });
  test('[BUG-02] rejeita data muito futura (3500-01-12)', { tag: '@known-bug' }, async ({ request }) => {
    await expectRejected(request, { date: '3500-01-12' });
  });
  for (const v of ['abc', '2024-13-45', '2024-02-30', '']) {
    test(`rejeita data inválida ${JSON.stringify(v)}`, async ({ request }) => { await expectRejected(request, { date: v }); });
  }
});

test.describe('RN03 · Tipo (preventiva | corretiva | inspeção)', () => {
  for (const t of ['preventiva', 'corretiva']) {
    test(`aceita type=${t}`, async ({ request }) => { await expectAccepted(request, { type: t }); });
  }
  test('aceita o tipo "inspeção" (grafia a confirmar no DevTools)', async ({ request }) => {
    // O PDF escreve "inspeção". Se a API usar outra grafia, registrar a divergência.
    await expectAccepted(request, { type: 'inspeção' });
  });
  for (const t of ['outro', '', 'PREVENTIVA', 'preventiva ', 123]) {
    test(`rejeita type=${JSON.stringify(t)}`, async ({ request }) => { await expectRejected(request, { type: t }); });
  }
});

test.describe('RN04 · Troca de óleo (tipo e quantidade; 0 < qtd ≤ 10)', () => {
  const oil = (overrides: Record<string, unknown>) => ({ oilChanged: true, oilType: '5W-30', oilQuantity: 3.5, ...overrides });

  test('aceita troca de óleo completa', async ({ request }) => { await expectAccepted(request, oil({})); });
  for (const q of [0.1, 1, 9.9, 10]) {
    test(`aceita oilQuantity=${q}`, async ({ request }) => { await expectAccepted(request, oil({ oilQuantity: q })); });
  }
  for (const q of [0, -1, 10.01, 11, 'abc', null]) {
    test(`rejeita oilQuantity=${JSON.stringify(q)}`, async ({ request }) => { await expectRejected(request, oil({ oilQuantity: q })); });
  }
  test('rejeita troca de óleo sem tipo de óleo', async ({ request }) => { await expectRejected(request, oil({ oilType: '' })); });
  test('rejeita troca de óleo sem tipo nem quantidade', async ({ request }) => {
    await expectRejected(request, oil({ oilType: '', oilQuantity: null }));
  });
  test('sem troca de óleo, tipo e quantidade não são exigidos', async ({ request }) => {
    await expectAccepted(request, { oilChanged: false, oilType: '', oilQuantity: null });
  });
});

test.describe('RN05 · Observações (opcionais, máx. 300, sem truncar)', () => {
  test('aceita observações vazias', async ({ request }) => { await expectAccepted(request, { notes: '' }); });
  test('aceita 299 e 300 caracteres e preserva o texto inteiro', async ({ request }) => {
    for (const n of [299, 300]) {
      const body = await expectAccepted(request, { notes: 'a'.repeat(n) });
      expect(body.notes.length, `notes com ${n} caracteres foram alteradas`).toBe(n);
    }
  });
  test('301 caracteres deve gerar validação, nunca truncamento silencioso', async ({ request }) => {
    const res = await postRevision(request, h, validRevision({ notes: S301 }));
    if (res.status() === 201) {
      const saved = await res.json();
      expect(saved.notes.length, 'aceitou 301 e guardou menos: truncamento silencioso').toBe(301);
      throw new Error('301 caracteres foram aceitos; RN05 pede validação (4xx).');
    }
    expect(isClientError(res.status())).toBe(true);
  });
  test('rejeita observação muito longa (5000 caracteres)', async ({ request }) => {
    await expectRejected(request, { notes: 'a'.repeat(5000) });
  });
  test('300 caracteres sozinhos não são alterados no GET', async ({ request }) => {
    const created = await expectAccepted(request, { notes: S300 });
    const list = await (await request.get('vehicles/1/revisions', { headers: h })).json();
    const found = list.data.find((r: { id: number }) => r.id === created.id);
    expect(found.notes).toBe(S300);
  });
});

test.describe('RN06 · Estados e histórico', () => {
  test('rascunho vazio é aceito (status draft)', async ({ request }) => {
    const { res, body } = await createDraft(request, h);
    expect(res.status()).toBe(201);
    expect(body).toMatchObject({ status: 'draft' });
  });

  test('rascunho incompleto pode ser editado', async ({ request }) => {
    const { body } = await createDraft(request, h);
    const put = await request.put(`revisions/${body.id}`, { headers: h, data: { mileage: 500 } });
    expect(put.status()).toBe(200);
    expect((await put.json()).mileage).toBe(500);
  });

  test('rascunho pode ser concluído quando cumpre RN01–RN05', async ({ request }) => {
    const { body } = await createDraft(request, h);
    const put = await request.put(`revisions/${body.id}`, {
      headers: h,
      data: { status: 'completed', mileage: 1000, date: '2024-05-10', type: 'preventiva' },
    });
    expect(put.status()).toBe(200);
    expect((await put.json()).status).toBe('completed');
  });

  test('rascunho incompleto não pode ser concluído', async ({ request }) => {
    const { body } = await createDraft(request, h);
    const put = await request.put(`revisions/${body.id}`, { headers: h, data: { status: 'completed' } });
    expect(isClientError(put.status())).toBe(true);
  });

  test('ao concluir via PUT, as RN01–RN05 também valem (km inválido + data futura)', async ({ request }) => {
    const { body } = await createDraft(request, h);
    const put = await request.put(`revisions/${body.id}`, {
      headers: h,
      data: { status: 'completed', mileage: -5, date: isoDate(1), type: 'preventiva' },
    });
    expect(isClientError(put.status())).toBe(true);
  });

  test('revisão concluída não pode ser editada', async ({ request }) => {
    const { body } = await createCompleted(request, h);
    const put = await request.put(`revisions/${body.id}`, { headers: h, data: { mileage: 123 } });
    expect(isClientError(put.status()), `veio ${put.status()}`).toBe(true);
    const list = await (await request.get('vehicles/1/revisions', { headers: h })).json();
    expect(list.data.find((r: { id: number }) => r.id === body.id).mileage).toBe(50000);
  });

  test('revisão concluída não pode voltar a rascunho', async ({ request }) => {
    const { body } = await createCompleted(request, h);
    const put = await request.put(`revisions/${body.id}`, { headers: h, data: { status: 'draft' } });
    expect(isClientError(put.status()), `veio ${put.status()}`).toBe(true);
    const list = await (await request.get('vehicles/1/revisions', { headers: h })).json();
    expect(list.data.find((r: { id: number }) => r.id === body.id).status).toBe('completed');
  });

  test('histórico exibe as revisões mais recentes primeiro', async ({ request }) => {
    const hh = sessionHeaders();
    const ids: number[] = [];
    for (const date of ['2024-01-01', '2024-02-01', '2024-03-01']) {
      const { body } = await createCompleted(request, hh, { date });
      ids.push(body.id);
    }
    const list = await (await request.get('vehicles/1/revisions', { headers: hh })).json();
    const returned = list.data.map((r: { id: number }) => r.id);
    expect(returned).toEqual([...ids].reverse());
  });

  test('status inválido é rejeitado', async ({ request }) => {
    const res = await postRevision(request, h, { status: 'qualquer' });
    expect(isClientError(res.status())).toBe(true);
  });

  test('veículo e revisão inexistentes retornam 404', async ({ request }) => {
    expect((await postRevision(request, h, { status: 'draft' }, 99999)).status()).toBe(404);
    expect((await request.put('revisions/99999', { headers: h, data: { mileage: 1 } })).status()).toBe(404);
  });
});
