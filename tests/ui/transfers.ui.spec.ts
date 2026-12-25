import { test, expect } from '../support/fixture.ts';
import { readLedger, postingsFor } from '../support/ledger.ts';
import { balancesAfter } from '../support/data.ts';

test.describe('Transfer journey', () => {
  test('shows seeded balances and completes a transfer with a receipt @smoke', async ({ page, request, demo, transferPage }) => {
    await transferPage.open(demo.url);

    await expect(transferPage.balance('everyday')).toHaveText('€100.00');
    await expect(transferPage.balance('savings')).toHaveText('€25.00');
    await transferPage.submitAmount('35.00');

    await expect(transferPage.status()).toHaveText('Transfer complete.');
    await expect(transferPage.receipt()).toBeVisible();
    const transferId = await transferPage.receiptId();
    expect(transferId).toBeGreaterThan(0);
    await expect(transferPage.balance('everyday')).toHaveText('€65.00');
    await expect(transferPage.balance('savings')).toHaveText('€60.00');

    const apiBalances = await request.get(`${demo.url}/api/accounts`);
    await expect(apiBalances.json()).resolves.toEqual([
      { id: 'everyday', cents: 6500 },
      { id: 'savings', cents: 6000 }
    ]);
    const ledger = readLedger(demo.dbPath);
    expect(ledger.transfers).toHaveLength(1);
    expect(ledger.postings).toEqual(postingsFor(transferId, 3500));
  });

  test('shows an insufficient-funds message and keeps balances unchanged', async ({ page, demo, transferPage }) => {
    await transferPage.open(demo.url);

    await transferPage.submitAmount('999.99');

    await expect(transferPage.status()).toHaveText('Not enough funds.');
    await expect(transferPage.balance('everyday')).toHaveText('€100.00');
    await expect(transferPage.balance('savings')).toHaveText('€25.00');
    await expect(transferPage.receipt()).toBeHidden();
    expect(readLedger(demo.dbPath)).toMatchObject({ transfers: [], postings: [] });
  });

  test('shows a safe message when the server rejects an invalid amount', async ({ page, demo, transferPage }) => {
    await transferPage.open(demo.url);

    await transferPage.submitAmount('abc');

    await expect(transferPage.status()).toHaveText('Transfer not confirmed.');
    await expect(transferPage.balance('everyday')).toHaveText('€100.00');
    await expect(transferPage.balance('savings')).toHaveText('€25.00');
    expect(readLedger(demo.dbPath).transfers).toHaveLength(0);
  });

  test('retains the amount and gives retry guidance after a network failure', async ({ page, demo, transferPage }) => {
    await transferPage.open(demo.url);
    await page.route('**/api/transfers', route => route.abort());

    await transferPage.submitAmount('10.00');

    await expect(transferPage.status()).toHaveText('Could not confirm transfer. Retry with the same amount.');
    await expect(transferPage.amountInput()).toHaveValue('10.00');
    await expect(transferPage.balance('everyday')).toHaveText('€100.00');
  });
});

test('recovers after the server commits but the response is lost @ui @reliability', async ({ page, api, demo, transferPage }) => {
  await transferPage.open(demo.url);
  // Let the real server persist the first request, then simulate losing the response.
  await page.route('**/api/transfers', async route => {
    const response = await route.fetch();
    expect(response.status()).toBe(201);
    await route.abort();
  }, { times: 1 });
  await transferPage.submitAmount('35.00');
  await expect(transferPage.status()).toHaveText('Could not confirm transfer. Retry with the same amount.');
  expect(readLedger(demo.dbPath).transfers).toHaveLength(1);
  const retryResponse = page.waitForResponse(r => r.url().endsWith('/api/transfers') && r.request().method() === 'POST');
  await transferPage.submitAmount('35.00');
  expect((await retryResponse).status()).toBe(200);
  await expect(transferPage.status()).toHaveText('Transfer complete.');
  await expect(transferPage.balance('everyday')).toHaveText('€65.00');
  await expect(transferPage.balance('savings')).toHaveText('€60.00');
  const id = await transferPage.receiptId();
  expect(await (await api.accounts()).json()).toEqual(balancesAfter(3500));
  const ledger = readLedger(demo.dbPath);
  expect(ledger.transfers).toHaveLength(1);
  expect(ledger.postings).toEqual(postingsFor(id, 3500));
});
