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
