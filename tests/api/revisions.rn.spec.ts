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
  for (const v of [1.5, 'abc', null, '']) {
    test(`rejeita mileage=${JSON.stringify(v)}`, async ({ request }) => { await expectRejected(request, { mileage: v }); });
  }
  // Expõe o BUG-18: valores fora de 0–999999 (e booleano) são aceitos como Concluída.
  for (const v of [-1, 1000000, true]) {
    test(`[BUG-18] rejeita mileage=${JSON.stringify(v)}`, { tag: '@known-bug' }, async ({ request }) => {
      await expectRejected(request, { mileage: v });
    });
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
  for (const v of ['abc', '2024-13-45', '']) {
    test(`rejeita data inválida ${JSON.stringify(v)}`, async ({ request }) => { await expectRejected(request, { date: v }); });
  }
  // Expõe o BUG-19: datas inexistentes e fora do formato ISO são aceitas.
  for (const v of ['2024-02-30', '2023-02-29', '10/05/2024']) {
    test(`[BUG-19] rejeita data inexistente ou fora do formato ${JSON.stringify(v)}`, { tag: '@known-bug' }, async ({ request }) => {
      await expectRejected(request, { date: v });
    });
  }
});

test.describe('RN03 · Tipo (preventiva | corretiva | inspeção)', () => {
  // O PDF escreve "inspeção"; o valor do contrato é "inspecao" (é o que o <select> da UI envia).
  // A API responde 400 "Tipo de revisão inválido" para "inspeção" com acento (ver relatório, Observações).
  for (const t of ['preventiva', 'corretiva', 'inspecao']) {
    test(`aceita type=${t}`, async ({ request }) => { await expectAccepted(request, { type: t }); });
  }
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
  for (const q of [0, -1, 10.01, 11, 'abc']) {
    test(`rejeita oilQuantity=${JSON.stringify(q)}`, async ({ request }) => { await expectRejected(request, oil({ oilQuantity: q })); });
  }
  // Expõe o BUG-20: com oilChanged=true, tipo e quantidade não são exigidos.
  test('[BUG-20] rejeita troca de óleo sem quantidade', { tag: '@known-bug' }, async ({ request }) => {
    await expectRejected(request, oil({ oilQuantity: null }));
  });
  test('[BUG-20] rejeita troca de óleo sem tipo de óleo', { tag: '@known-bug' }, async ({ request }) => {
    await expectRejected(request, oil({ oilType: '' }));
  });
  test('[BUG-20] rejeita troca de óleo sem tipo nem quantidade', { tag: '@known-bug' }, async ({ request }) => {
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
  // Expõe o BUG-21: acima de 300 a API responde 201 e corta o texto em 300 sem avisar.
  test('[BUG-21] 301 caracteres deve gerar validação, nunca truncamento silencioso', { tag: '@known-bug' }, async ({ request }) => {
    await expectRejected(request, { notes: S301 });
  });
  test('[BUG-21] rejeita observação muito longa (5000 caracteres)', { tag: '@known-bug' }, async ({ request }) => {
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

  test('[BUG-18] ao concluir rascunho via PUT, km negativo é recusado', { tag: '@known-bug' }, async ({ request }) => {
    // Expõe o BUG-18 também no PUT.
    const { body } = await createDraft(request, h);
    const put = await request.put(`revisions/${body.id}`, {
      headers: h,
      data: { status: 'completed', mileage: -5, date: '2024-05-10', type: 'preventiva' },
    });
    expect(isClientError(put.status()), `veio ${put.status()}`).toBe(true);
  });

  test('[BUG-02] ao concluir rascunho via PUT, data futura é recusada', { tag: '@known-bug' }, async ({ request }) => {
    // Expõe o BUG-02 também no PUT.
    const { body } = await createDraft(request, h);
    const put = await request.put(`revisions/${body.id}`, {
      headers: h,
      data: { status: 'completed', mileage: 1000, date: isoDate(1), type: 'preventiva' },
    });
    expect(isClientError(put.status()), `veio ${put.status()}`).toBe(true);
  });

  test('[BUG-22] revisão concluída não pode ser editada', { tag: '@known-bug' }, async ({ request }) => {
    // Expõe o BUG-22: PUT numa concluída responde 200 e altera o registro.
    const { body } = await createCompleted(request, h);
    const put = await request.put(`revisions/${body.id}`, { headers: h, data: { mileage: 123 } });
    expect(isClientError(put.status()), `veio ${put.status()}`).toBe(true);
    const list = await (await request.get('vehicles/1/revisions', { headers: h })).json();
    expect(list.data.find((r: { id: number }) => r.id === body.id).mileage).toBe(50000);
  });

  test('[BUG-23] revisão concluída não pode voltar a rascunho', { tag: '@known-bug' }, async ({ request }) => {
    // Expõe o BUG-23: PUT {status:"draft"} numa concluída responde 200.
    const { body } = await createCompleted(request, h);
    const put = await request.put(`revisions/${body.id}`, { headers: h, data: { status: 'draft' } });
    expect(isClientError(put.status()), `veio ${put.status()}`).toBe(true);
    const list = await (await request.get('vehicles/1/revisions', { headers: h })).json();
    expect(list.data.find((r: { id: number }) => r.id === body.id).status).toBe('completed');
  });

  test('[BUG-24] histórico exibe as revisões mais recentes (pela data) primeiro', { tag: '@known-bug' }, async ({ request }) => {
    // Expõe o BUG-24: a lista segue a ordem de cadastro, não a data da revisão.
    // As datas são cadastradas fora de ordem de propósito, para distinguir os dois critérios.
    const hh = sessionHeaders();
    for (const date of ['2024-03-01', '2023-01-01', '2024-06-01']) {
      await createCompleted(request, hh, { date });
    }
    const list = await (await request.get('vehicles/1/revisions', { headers: hh })).json();
    expect(list.data.map((r: { date: string }) => r.date)).toEqual(['2024-06-01', '2024-03-01', '2023-01-01']);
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
