import { Page, Locator, expect } from '@playwright/test';
import { CREDENTIALS } from '../support/data';

/**
 * Page objects. Se algum seletor não bater com a tela, ajuste AQUI
 * (um único lugar) e todos os testes continuam funcionando.
 */
export class LoginPage {
  constructor(private page: Page) {}

  email = () => this.page.locator('input[type="email"], input[name="email"], input[placeholder*="mail" i]').first();
  password = () => this.page.locator('input[type="password"]').first();
  submit = () => this.page.getByRole('button', { name: /entrar|login|acessar/i }).first();

  async goto() {
    await this.page.goto('/');
  }

  async login(email = CREDENTIALS.email, password = CREDENTIALS.password) {
    await this.email().fill(email);
    if (password) await this.password().fill(password);
    await this.submit().click();
  }
}

export class CatalogPage {
  constructor(private page: Page) {}

  search = () => this.page.getByPlaceholder('Buscar por marca ou modelo...');
  manualButtons = () => this.page.getByRole('button', { name: 'Ver manual' }).or(this.page.getByRole('link', { name: 'Ver manual' }));
  logout = () => this.page.getByText('Sair', { exact: true });

  /** Card = ancestral mais próximo do título que contém um "Ver manual". */
  card(title: string): Locator {
    return this.page
      .getByText(title, { exact: true })
      .locator('xpath=ancestor::*[.//*[normalize-space()="Ver manual"]][1]');
  }

  favoriteButton(title: string): Locator {
    // No card, o 1º botão é "Ver manual" e o 2º é a estrela.
    return this.card(title).locator('button').nth(1);
  }

  /** Número exibido no badge "Favoritos" do menu. */
  async favoritesCount(): Promise<number> {
    const text = (await this.page.locator('nav, header').getByText(/Favoritos/).first().innerText()) ?? '';
    const m = text.match(/(\d+)/);
    return m ? Number(m[1]) : 0;
  }

  async openManual(title: string) {
    await this.card(title).getByText('Ver manual').click();
  }
}

export class RevisionPage {
  constructor(private page: Page) {}

  mileage = () => this.page.getByLabel('Quilometragem');
  date = () => this.page.getByLabel('Data da revisão');
  type = () => this.page.getByLabel('Tipo de revisão');
  oilChanged = () => this.page.getByLabel('Houve troca de óleo');
  notes = () => this.page.getByLabel('Observações');
  saveDraft = () => this.page.getByRole('button', { name: 'Salvar rascunho' });
  complete = () => this.page.getByRole('button', { name: 'Concluir revisão' });
  history = () => this.page.getByRole('heading', { name: 'Histórico de revisões' });

  async openFromManual() {
    await this.page.getByRole('button', { name: /realizar revisão/i }).or(
      this.page.getByRole('link', { name: /realizar revisão/i }),
    ).first().click();
    await expect(this.page.getByText('Revisão do veículo')).toBeVisible();
  }
}
