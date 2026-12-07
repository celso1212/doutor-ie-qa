import { test, expect } from '@playwright/test';

test.describe('API · Veículos (contrato)', () => {
  test('GET /vehicles retorna total e lista com o formato esperado', async ({ request }) => {
    const res = await request.get('vehicles');
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.total).toBe(8);
    expect(body.data).toHaveLength(8);
    for (const v of body.data) {
      expect(v).toEqual(
        expect.objectContaining({
          id: expect.any(Number),
          brand: expect.any(String),
          model: expect.any(String),
          year: expect.any(Number),
          engine: expect.any(String),
        }),
      );
    }
  });

  test('GET /vehicles/1 retorna detalhes com specs e electrical', async ({ request }) => {
    const res = await request.get('vehicles/1');
    expect(res.status()).toBe(200);
    const v = await res.json();
    expect(v).toMatchObject({ id: 1, brand: 'Chevrolet', model: 'Onix' });
    expect(v.specs).toEqual(
      expect.objectContaining({
        brakeFluid: expect.any(String),
        fuelTankLiters: expect.any(Number),
        oilChangeIntervalKm: expect.any(Number),
        engineOil: expect.objectContaining({ type: expect.any(String), capacityLiters: expect.any(Number) }),
      }),
    );
    expect(Array.isArray(v.electrical)).toBe(true);
  });

  test('GET /vehicles/1/specs retorna as especificações técnicas', async ({ request }) => {
    const res = await request.get('vehicles/1/specs');
    expect(res.status()).toBe(200);
    expect(await res.json()).toHaveProperty('sparkPlugTorqueNm');
  });

  test('[BUG-03] paginação: page=1&limit=5 deve retornar os ids 1 a 5', { tag: '@known-bug' }, async ({ request }) => {
    // Expõe o BUG-03: retorna os ids 6, 7 e 8 (offset errado).
    const body = await (await request.get('vehicles?page=1&limit=5')).json();
    expect(body.data.map((v: { id: number }) => v.id)).toEqual([1, 2, 3, 4, 5]);
  });

  test('[BUG-03] paginação: page=2&limit=5 deve retornar os ids 6 a 8', { tag: '@known-bug' }, async ({ request }) => {
    const body = await (await request.get('vehicles?page=2&limit=5')).json();
    expect(body.data.map((v: { id: number }) => v.id)).toEqual([6, 7, 8]);
  });

  test('[BUG-10] page=-1 deve ter o mesmo tratamento de page=0 (400 ou volta para a página 1)', { tag: '@known-bug' }, async ({ request }) => {
    // Expõe o BUG-10: page=0 volta para page=1, mas page=-1 responde 200 com {"page":-1,"data":[]}.
    const res = await request.get('vehicles?page=-1');
    if (res.status() === 400) return;
    expect(res.status()).toBe(200);
    expect((await res.json()).page).toBe(1);
  });

  test('[BUG-08] limit=99999 deve retornar todos os veículos', { tag: '@known-bug' }, async ({ request }) => {
    const body = await (await request.get('vehicles?limit=99999')).json();
    expect(body.data.length).toBe(8);
  });

  test('[BUG-05] veículo inexistente deve retornar 404', { tag: '@known-bug' }, async ({ request }) => {
    const res = await request.get('vehicles/99999');
    expect(res.status()).toBe(404);
  });

  test('[BUG-05] id não numérico deve retornar 400/404', { tag: '@known-bug' }, async ({ request }) => {
    const res = await request.get('vehicles/abc');
    expect([400, 404]).toContain(res.status());
  });

  test('[BUG-16] capacidade de óleo do Fiat Argo deve estar numa faixa plausível', { tag: '@known-bug' }, async ({ request }) => {
    // Expõe o BUG-16: engineOil.capacityLiters = 45 (os demais veículos ficam entre 3.2 e 4.5).
    const specs = await (await request.get('vehicles/3/specs')).json();
    expect(specs.engineOil.capacityLiters).toBeGreaterThan(0);
    expect(specs.engineOil.capacityLiters).toBeLessThanOrEqual(10);
  });

  test('[BUG-26] rota inexistente da API deve retornar 404 em JSON', { tag: '@known-bug' }, async ({ request }) => {
    // Expõe o BUG-26: GET em rota não mapeada devolve 200 com o index.html da tela.
    const res = await request.get('rota-que-nao-existe');
    expect(res.status()).toBe(404);
    expect(res.headers()['content-type']).toContain('application/json');
  });

  test('[BUG-04] torque da vela do Onix deve estar numa faixa plausível', { tag: '@known-bug' }, async ({ request }) => {
    // Expõe o BUG-04: o valor retornado é 200 Nm (esperado algo próximo de 25 Nm).
    const specs = await (await request.get('vehicles/1/specs')).json();
    expect(specs.sparkPlugTorqueNm).toBeGreaterThan(10);
    expect(specs.sparkPlugTorqueNm).toBeLessThanOrEqual(40);
  });
});
