import { createBdd } from 'playwright-bdd';
import type { APIResponse } from '@playwright/test';
import { test as base, expect } from '../support/fixture.ts';
import { INITIAL_BALANCES } from '../support/data.ts';
import { readLedger } from '../support/ledger.ts';
import { expectContract } from '../api/contracts/schemas.ts';

export const test = base.extend<{ responses: APIResponse[] }>({
  responses: async ({}, use) => { await use([]); }
});

const { Given, When, Then } = createBdd(test);
function latest(responses: APIResponse[]) {
  const response = responses.at(-1);
  if (!response) throw new Error('No API response recorded for this scenario');
  return response;
}

When('I request GET {string}', async ({ api, responses }, path: string) => {
  responses.push(await api.get(path));
});
When('I submit a transfer with request ID {string} and cents {float}', async ({ api, responses }, requestId: string, cents: number) => {
  responses.push(await api.transfer({ requestId, cents }));
});
When('I submit {int} cents with request ID {string}', async ({ api, responses }, cents: number, requestId: string) => {
  responses.push(await api.transfer({ requestId, cents }));
});
When('I transfer {int} cents with request ID {string}', async ({ api, responses }, cents: number, requestId: string) => {
  responses.push(await api.transfer({ requestId, cents }));
});
Given('a transfer of {int} cents has been accepted with request ID {string}', async ({ api, responses }, cents: number, requestId: string) => {
  const response = await api.transfer({ requestId, cents });
  expect(response.status()).toBe(201);
  responses.push(response);
});
Given('no transfers have been submitted', async ({ demo }) => {
  expect(readLedger(demo.dbPath).transfers).toEqual([]);
});
When(/I submit a transfer as text\/plain/, async ({ api, responses }) => {
  responses.push(await api.raw('{"requestId":"media","cents":100}', 'text/plain'));
});
When(/I submit a malformed JSON body with application\/json content type/, async ({ api, responses }) => {
  responses.push(await api.raw('{"requestId":', 'application/json'));
});
When('I submit a JSON body larger than 1024 bytes', async ({ api, responses }) => {
  responses.push(await api.transfer({ requestId: 'oversize', cents: 100, extra: 'x'.repeat(1200) }));
});
Then('the API responds with HTTP {int}', async ({ responses }, status: number) => {
  expect(latest(responses).status()).toBe(status);
});
Then('the API responds with HTTP {int} and code {string}', async ({ responses }, status: number, code: string) => {
  const response = latest(responses);
  expect(response.status()).toBe(status);
  const body = await response.json();
  expectContract('error', body);
  expect(body).toEqual({ code });
});
Then(/the response content type is application\/json/, async ({ responses }) => {
  expect(latest(responses).headers()['content-type']).toContain('application/json');
});
Then('the response has a no-store cache policy', async ({ responses }) => {
  expect(latest(responses).headers()['cache-control']).toBe('no-store');
});
Then('the accounts are ordered by ID', async ({ responses }) => {
  const body = await latest(responses).json();
  expectContract('accounts', body);
  expect(body.map((account: { id: string }) => account.id)).toEqual(['everyday', 'savings']);
});
Then('Everyday is {int} cents', async ({ responses }, cents: number) => {
  expect(await latest(responses).json()).toContainEqual({ id: 'everyday', cents });
});
Then('Savings is {int} cents', async ({ responses }, cents: number) => {
  expect(await latest(responses).json()).toContainEqual({ id: 'savings', cents });
});
Given('the Everyday account has {int} cents', async ({ api }, cents: number) => {
  expect(await (await api.accounts()).json()).toContainEqual({ id: 'everyday', cents });
});
Given('the Savings account has {int} cents', async ({ api }, cents: number) => {
  expect(await (await api.accounts()).json()).toContainEqual({ id: 'savings', cents });
});
Then('the Everyday balance is {int} cents', async ({ api }, cents: number) => {
  expect(await (await api.accounts()).json()).toContainEqual({ id: 'everyday', cents });
});
Then('the Everyday balance is zero cents', async ({ api }) => {
  expect(await (await api.accounts()).json()).toContainEqual({ id: 'everyday', cents: 0 });
});
Then('the Savings balance is {int} cents', async ({ api }, cents: number) => {
  expect(await (await api.accounts()).json()).toContainEqual({ id: 'savings', cents });
});
Then('both account balances remain unchanged', async ({ api }) => {
  expect(await (await api.accounts()).json()).toEqual(INITIAL_BALANCES);
});
Then('account balances remain unchanged', async ({ api }) => {
  expect(await (await api.accounts()).json()).toEqual(INITIAL_BALANCES);
});
Then('exactly one transfer is stored', async ({ demo }) => {
  expect(readLedger(demo.dbPath).transfers).toHaveLength(1);
});
Then('no transfer is stored', async ({ demo }) => {
  expect(readLedger(demo.dbPath).transfers).toHaveLength(0);
});
Then('no transfer or ledger posting is stored', async ({ demo }) => {
  expect(readLedger(demo.dbPath)).toMatchObject({ transfers: [], postings: [] });
});
Then('the ledger has one debit of {int} cents and one credit of {int} cents', async ({ demo, responses }, debit: number, credit: number) => {
  const { id } = await latest(responses).json();
  expect(readLedger(demo.dbPath).postings).toEqual([
    { transfer_id: id, account: 'everyday', delta: debit },
    { transfer_id: id, account: 'savings', delta: credit }
  ]);
});
Then('the posting deltas sum to zero', async ({ demo }) => {
  expect(readLedger(demo.dbPath).postings.reduce((sum, p) => sum + p.delta, 0)).toBe(0);
});
Then('the first response is HTTP {int}', async ({ responses }, status: number) => {
  expect(responses[0].status()).toBe(status);
});
Then('the retry response is HTTP {int}', async ({ responses }, status: number) => {
  expect(latest(responses).status()).toBe(status);
});
Then('both responses contain the same transfer ID', async ({ responses }) => {
  const body = await responses[0].json();
  expectContract('transfer', body);
  expect(await latest(responses).json()).toEqual(body);
});
Then('exactly one transfer and two postings are stored', async ({ demo }) => {
  const ledger = readLedger(demo.dbPath);
  expect(ledger.transfers).toHaveLength(1);
  expect(ledger.postings).toHaveLength(2);
});
Then('the original transfer remains the only stored transfer', async ({ demo, responses }) => {
  const body = await responses[0].json();
  expect(readLedger(demo.dbPath).transfers).toEqual([
    { id: body.id, request_id: 'conflict-key', cents: 1000 }
  ]);
});

Given('I open the NovaBank transfer page', async ({ transferPage, demo }) => {
  await transferPage.open(demo.url);
});
Then('I see Everyday balance {string}', async ({ transferPage }, amount: string) => {
  await expect(transferPage.balance('everyday')).toHaveText(amount);
});
Then('I see Savings balance {string}', async ({ transferPage }, amount: string) => {
  await expect(transferPage.balance('savings')).toHaveText(amount);
});
When('I transfer {string} euros', async ({ transferPage }, amount: string) => {
  await transferPage.submitAmount(amount);
});
Then('I see {string}', async ({ transferPage }, message: string) => {
  await expect(transferPage.status()).toHaveText(message);
});
Then('I see a transfer receipt', async ({ transferPage }) => {
  await expect(transferPage.receipt()).toBeVisible();
  expect(await transferPage.receiptId()).toBeGreaterThan(0);
});
Then('Everyday shows {string}', async ({ transferPage }, amount: string) => {
  await expect(transferPage.balance('everyday')).toHaveText(amount);
});
Then('Savings shows {string}', async ({ transferPage }, amount: string) => {
  await expect(transferPage.balance('savings')).toHaveText(amount);
});
Then('the displayed balances remain unchanged', async ({ transferPage }) => {
  await expect(transferPage.balance('everyday')).toHaveText('€100.00');
  await expect(transferPage.balance('savings')).toHaveText('€25.00');
});
Then('no receipt is shown', async ({ transferPage }) => {
  await expect(transferPage.receipt()).toBeHidden();
});
Given('the transfer endpoint is unavailable', async ({ page }) => {
  await page.route('**/api/transfers', route => route.abort());
});
Then('the amount remains in the form', async ({ transferPage }) => {
  await expect(transferPage.amountInput()).toHaveValue('10.00');
});
