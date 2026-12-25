import { expect, type Page } from '@playwright/test';

export class TransferPage {
  private readonly page: Page;
  constructor(page: Page) { this.page = page; }

  async open(baseUrl: string) {
    await this.page.goto(baseUrl);
    await expect(this.page.getByRole('heading', { name: 'NovaBank' })).toBeVisible();
    await expect(this.page.getByText('€100.00')).toBeVisible();
  }

  amountInput() {
    return this.page.getByRole('textbox', { name: 'Amount (€)' });
  }

  transferButton() {
    return this.page.getByRole('button', { name: 'Transfer', exact: true });
  }

  status() {
    return this.page.locator('[role="status"]');
  }

  receipt() {
    return this.page.locator('#receipt');
  }

  balance(account: 'everyday' | 'savings') {
    return this.page.locator('#' + account);
  }

  async receiptId() {
    await expect(this.page.locator('#transfer-id')).toHaveText(/^\d+$/);
    return Number(await this.page.locator('#transfer-id').textContent());
  }

  async submitAmount(amount: string) {
    await this.amountInput().fill(amount);
    await this.transferButton().click();
  }
}
