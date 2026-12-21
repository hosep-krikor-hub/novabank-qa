import { expect, type Page } from '@playwright/test';

export class TransferPage {
  constructor(private readonly page: Page) {}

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

  async submitAmount(amount: string) {
    await this.amountInput().fill(amount);
    await this.transferButton().click();
  }
}
