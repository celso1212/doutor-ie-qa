import { Page, Locator, expect } from '@playwright/test';
import { CREDENTIALS } from '../support/data';

/**
 * Page objects. O app expõe `data-testid` em todos os elementos usados aqui,
 * então os seletores usam `getByTestId` (estáveis a mudanças de texto e layout).
 * Se algum seletor mudar, ajuste AQUI e todos os testes continuam funcionando.
 *
 * Observação: o app é uma SPA de URL única (tudo em `/`) e cada contexto de
 * navegador gera o seu próprio `die_sid` (X-Session-Id). Por isso cada teste
 * começa com favoritos e revisões zerados.
 */
export class LoginPage {
  constructor(private page: Page) {}

  email = () => this.page.getByTestId('login-email');
  password = () => this.page.getByTestId('login-password');
  submit = () => this.page.getByTestId('login-submit');
  error = () => this.page.getByTestId('login-error');

  async goto() {
    await this.page.goto('/');
  }

  async login(email = CREDENTIALS.email, password = CREDENTIALS.password) {
    await this.email().fill(email);
    await this.password().fill(password);
    await this.submit().click();
  }
}

export class CatalogPage {
  constructor(private page: Page) {}

  view = () => this.page.getByTestId('catalog-view');
  search = () => this.page.getByTestId('search-input');
  sortByYear = () => this.page.getByTestId('sort-year');
  cards = () => this.page.getByTestId('vehicle-grid').getByTestId('vehicle-card');
  titles = () => this.page.getByTestId('vehicle-grid').getByTestId('vehicle-title');
  emptyState = () => this.page.getByTestId('empty-state');
  navCatalog = () => this.page.getByTestId('nav-catalog');
  navFavorites = () => this.page.getByTestId('nav-favorites');
  favoritesBadge = () => this.page.getByTestId('favorites-count');
  logout = () => this.page.getByTestId('logout-btn');

  card(title: string): Locator {
    return this.cards().filter({ has: this.page.getByTestId('vehicle-title').getByText(title, { exact: true }) });
  }

  favoriteButton(title: string): Locator {
    return this.card(title).getByTestId('favorite-btn');
  }

  /** Número exibido no badge "Favoritos" do menu. */
  async favoritesCount(): Promise<number> {
    return Number((await this.favoritesBadge().textContent())?.trim() ?? 'NaN');
  }

  /** Anos dos cards, na ordem em que aparecem. */
  async years(): Promise<number[]> {
    const metas = await this.cards().locator('.meta').allTextContents();
    return metas.map((m) => Number(m.match(/\d{4}/)?.[0]));
  }

  async openManual(title: string) {
    await this.card(title).getByTestId('open-vehicle').click();
    await expect(this.page.getByTestId('detail-title')).toHaveText(title);
  }
}

export class FavoritesPage {
  constructor(private page: Page) {}

  view = () => this.page.getByTestId('favorites-view');
  cards = () => this.page.getByTestId('favorites-grid').getByTestId('vehicle-card');
  empty = () => this.page.getByTestId('favorites-empty');

  removeButton(title: string): Locator {
    return this.cards().filter({ hasText: title }).getByTestId('favorite-btn');
  }
}

export class ManualPage {
  constructor(private page: Page) {}

  title = () => this.page.getByTestId('detail-title');
  back = () => this.page.getByTestId('detail-back');
  startReview = () => this.page.getByTestId('start-review');
  spec = (id: string) => this.page.getByTestId(id);
}

export class RevisionPage {
  constructor(private page: Page) {}

  mileage = () => this.page.getByTestId('revision-mileage');
  date = () => this.page.getByTestId('revision-date');
  type = () => this.page.getByTestId('revision-type');
  oilChanged = () => this.page.getByTestId('revision-oil-changed');
  oilType = () => this.page.getByTestId('revision-oil-type');
  oilQuantity = () => this.page.getByTestId('revision-oil-quantity');
  notes = () => this.page.getByTestId('revision-notes');
  error = () => this.page.getByTestId('revision-error');
  mode = () => this.page.getByTestId('revision-mode');
  saveDraft = () => this.page.getByTestId('save-draft');
  complete = () => this.page.getByTestId('complete-review');
  items = () => this.page.getByTestId('revision-list').getByTestId('revision-item');
  emptyHistory = () => this.page.getByTestId('revision-empty');

  /**
   * Clica em "Salvar rascunho" ou "Concluir revisão" e só retorna quando o resultado
   * estiver na tela: ou a mensagem de erro (bloqueou), ou o histórico já redesenhado (salvou).
   *
   * Por quê: no app, salvar = POST/PUT → limpa o formulário → GET → redesenha a lista.
   * Uma asserção sobre o estado ANTERIOR (ex.: "continua Concluída") passaria na lista
   * antiga, antes do redesenho. Para evitar o falso positivo, os itens atuais são marcados
   * como "stale" e esperamos que todos sejam substituídos.
   */
  async submit(button: Locator) {
    await this.page.getByTestId('revision-list').evaluate((list) =>
      list.querySelectorAll('[data-testid="revision-item"]').forEach((el) => el.setAttribute('data-stale', '')),
    );
    const saved = this.page
      .waitForResponse((r) => /\/api\/(vehicles\/\d+\/revisions|revisions\/\d+)$/.test(r.url()) && ['POST', 'PUT'].includes(r.request().method()))
      .then((r) => r.ok());
    const blockedOnScreen = this.error().waitFor({ state: 'visible' }).then(() => false);
    await button.click();
    if (!(await Promise.race([saved, blockedOnScreen]))) {
      await expect(this.error()).toBeVisible();
      return;
    }
    await expect(this.items().first()).toBeVisible();
    await expect(this.page.locator('[data-testid="revision-item"][data-stale]')).toHaveCount(0);
  }

  /** A partir do manual aberto, entra na tela "Revisão do veículo". */
  async openFromManual() {
    await this.page.getByTestId('start-review').click();
    await expect(this.page.getByTestId('revision-form')).toBeVisible();
  }

  /** Preenche os campos informados (os omitidos ficam como estão). */
  async fill(data: { mileage?: string; date?: string; type?: string; notes?: string; oil?: { type: string; quantity: string } }) {
    if (data.mileage !== undefined) await this.mileage().fill(data.mileage);
    if (data.date !== undefined) await this.date().fill(data.date);
    if (data.type !== undefined) await this.type().selectOption({ label: data.type });
    if (data.notes !== undefined) await this.notes().fill(data.notes);
    if (data.oil) {
      await this.oilChanged().check();
      await this.oilType().fill(data.oil.type);
      await this.oilQuantity().fill(data.oil.quantity);
    }
  }
}
