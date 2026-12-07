import { test, expect } from '@playwright/test';
import { LoginPage, CatalogPage, ManualPage } from './pages';

/** Formata litros como a tela exibe: vírgula decimal e sem ",0" (ex.: 44 -> "44 L", 4.4 -> "4,4 L"). */
const litros = (n: number) => `${String(n).replace('.', ',')} L`;

test.describe('UI · Manual do veículo', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).goto();
    await new LoginPage(page).login();
  });

  test('manual exibe as especificações retornadas pela API', async ({ page, request }) => {
    const specs = await (await request.get('/api/vehicles/2/specs')).json();
    await new CatalogPage(page).openManual('Chevrolet Cruze');
    const manual = new ManualPage(page);
    await expect(manual.spec('spec-wheel-torque')).toHaveText(`${specs.wheelNutTorqueNm} Nm`);
    await expect(manual.spec('spec-brake-fluid')).toHaveText(specs.brakeFluid);
    await expect(manual.spec('spec-oil-type')).toHaveText(`${specs.engineOil.type} · ${specs.engineOil.capacityLiters} L`);
    await expect(manual.spec('electrical-table').locator('tbody tr')).toHaveCount(specs.electrical.length);
  });

  test('[BUG-15] capacidade do tanque exibida é a mesma da API', { tag: '@known-bug' }, async ({ page, request }) => {
    // Expõe o BUG-15: a API retorna 44 L para o Onix e a tela exibe "4,4 L" (valor dividido por 10).
    const specs = await (await request.get('/api/vehicles/1/specs')).json();
    await new CatalogPage(page).openManual('Chevrolet Onix');
    await expect(new ManualPage(page).spec('spec-fuel-tank')).toHaveText(litros(specs.fuelTankLiters));
  });

  test('[BUG-16] capacidade de óleo do Fiat Argo é plausível (até 10 L)', { tag: '@known-bug' }, async ({ page }) => {
    // Expõe o BUG-16: o manual do Argo exibe "5W-40 · 45 L".
    await new CatalogPage(page).openManual('Fiat Argo');
    const texto = (await new ManualPage(page).spec('spec-oil-type').textContent()) ?? '';
    const capacidade = Number(texto.match(/([\d.,]+)\s*L/)?.[1].replace(',', '.'));
    expect(capacidade).toBeGreaterThan(0);
    expect(capacidade).toBeLessThanOrEqual(10);
  });
});
