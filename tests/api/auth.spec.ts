import { test, expect } from '@playwright/test';
import { CREDENTIALS } from '../support/data';

test.describe('API · POST /login', () => {
  test('credenciais válidas retornam 200 e token', async ({ request }) => {
    const res = await request.post('login', { data: CREDENTIALS });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ name: expect.any(String), email: CREDENTIALS.email });
    expect(body.token).toEqual(expect.any(String));
  });

  test('e-mail inexistente retorna 401', async ({ request }) => {
    const res = await request.post('login', { data: { email: 'naoexiste@x.com', password: 'Teste123' } });
    expect(res.status()).toBe(401);
    expect(await res.json()).toHaveProperty('error');
  });

  test('body vazio retorna 401', async ({ request }) => {
    const res = await request.post('login', { data: {} });
    expect(res.status()).toBe(401);
  });

  test('[BUG-01] senha errada deve retornar 401', { tag: '@known-bug' }, async ({ request }) => {
    // Expõe o BUG-01: a API devolve 200 + token com qualquer senha.
    const res = await request.post('login', { data: { email: CREDENTIALS.email, password: 'errada' } });
    expect(res.status()).toBe(401);
  });

  test('[BUG-01] senha ausente deve ser recusada (400/401)', { tag: '@known-bug' }, async ({ request }) => {
    const res = await request.post('login', { data: { email: CREDENTIALS.email } });
    expect([400, 401]).toContain(res.status());
  });
});

test.describe('API · Autenticação nos endpoints de dados', () => {
  // Expõe o BUG-25: nenhum endpoint exige o token emitido pelo login.
  const sid = { 'X-Session-Id': `auth-${Date.now()}` };

  test('[BUG-25] favoritos sem token devem retornar 401', { tag: '@known-bug' }, async ({ request }) => {
    expect((await request.get('favorites', { headers: sid })).status()).toBe(401);
    expect((await request.post('favorites', { headers: sid, data: { vehicleId: 1 } })).status()).toBe(401);
  });

  test('[BUG-25] favoritos com token inválido devem retornar 401', { tag: '@known-bug' }, async ({ request }) => {
    const headers = { ...sid, Authorization: 'Bearer token-falso' };
    expect((await request.get('favorites', { headers })).status()).toBe(401);
  });

  test('[BUG-25] revisões sem token devem retornar 401', { tag: '@known-bug' }, async ({ request }) => {
    const res = await request.post('vehicles/1/revisions', { headers: sid, data: { status: 'draft' } });
    expect(res.status()).toBe(401);
  });
});
