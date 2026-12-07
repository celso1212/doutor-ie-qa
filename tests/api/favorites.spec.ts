import { test, expect } from '@playwright/test';
import { sessionHeaders } from '../support/api';

test.describe('API · Favoritos', () => {
  test('adicionar, listar e remover um favorito', async ({ request }) => {
    const headers = sessionHeaders();

    const add = await request.post('favorites', { headers, data: { vehicleId: 1 } });
    expect(add.status()).toBe(201);

    const list = await (await request.get('favorites', { headers })).json();
    expect(list.count).toBe(1);

    const del = await request.delete('favorites/1', { headers });
    expect(del.status()).toBe(200);

    const after = await (await request.get('favorites', { headers })).json();
    expect(after.count).toBe(0);
  });

  test('favoritos são isolados por X-Session-Id', async ({ request }) => {
    const a = sessionHeaders();
    const b = sessionHeaders();
    await request.post('favorites', { headers: a, data: { vehicleId: 2 } });
    const listB = await (await request.get('favorites', { headers: b })).json();
    expect(listB.count).toBe(0);
  });

  test('[BUG-06] favoritar o mesmo veículo duas vezes não deve duplicar', { tag: '@known-bug' }, async ({ request }) => {
    const headers = sessionHeaders();
    await request.post('favorites', { headers, data: { vehicleId: 1 } });
    await request.post('favorites', { headers, data: { vehicleId: 1 } });
    const list = await (await request.get('favorites', { headers })).json();
    expect(list.count).toBe(1);
  });

  test('[BUG-07] favoritar veículo inexistente deve retornar 404', { tag: '@known-bug' }, async ({ request }) => {
    const res = await request.post('favorites', { headers: sessionHeaders(), data: { vehicleId: 99999 } });
    expect(res.status()).toBe(404);
  });

  test('[BUG-07] vehicleId inválido ou ausente deve retornar 400', { tag: '@known-bug' }, async ({ request }) => {
    const headers = sessionHeaders();
    const bad = await request.post('favorites', { headers, data: { vehicleId: 'abc' } });
    const empty = await request.post('favorites', { headers, data: {} });
    expect(bad.status()).toBe(400);
    expect(empty.status()).toBe(400);
  });

  test('[BUG-11] remover favorito inexistente deve retornar 404', { tag: '@known-bug' }, async ({ request }) => {
    const res = await request.delete('favorites/1', { headers: sessionHeaders() });
    expect(res.status()).toBe(404);
  });
});
