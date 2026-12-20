import { DatabaseSync } from 'node:sqlite';
import { test, expect } from './fixture.ts';

const seed = [{ id: 'everyday', cents: 10000 }, { id: 'savings', cents: 2500 }];
const after = [{ id: 'everyday', cents: 6500 }, { id: 'savings', cents: 6000 }];

function readPostings(dbPath: string) {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    return db.prepare('SELECT transfer_id, account, delta FROM postings ORDER BY transfer_id, account').all();
  } finally { db.close(); }
}

function expectedPostings(id: number) {
  return [
    { transfer_id: id, account: 'everyday', delta: -3500 },
    { transfer_id: id, account: 'savings', delta: 3500 }
  ];
}

test('Browser transfer reconciles with REST and two ledger postings', async ({ page, request, demo }) => {
  await page.goto(demo.url);
  await expect(page.getByRole('region', { name: 'Balances' })).toContainText('€100.00');
  await page.getByLabel('Amount (€)').fill('35.00');
  const write = page.waitForResponse(r => r.url() === demo.url + '/api/transfers' && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Transfer', exact: true }).click();
  const response = await write;
  expect(response.status()).toBe(201);
  await expect(page.locator('p[role=status]')).toHaveText('Transfer complete.');
  await expect(page.locator('#transfer-id')).toHaveText(/^\d+$/);
  const id = Number(await page.locator('#transfer-id').textContent());
  await expect(page.locator('#everyday')).toHaveText('€65.00');
  await expect(page.locator('#savings')).toHaveText('€60.00');
  const saved = await request.get(demo.url + '/api/accounts');
  expect(saved.ok()).toBe(true);
  expect(await saved.json()).toEqual(after);
  expect(readPostings(demo.dbPath)).toEqual(expectedPostings(id));
});

test('Insufficient funds leaves balances and ledger untouched', async ({ request, demo }) => {
  const url = demo.url + '/api/transfers';
  const refused = await request.post(url, { data: { requestId: 'limit', cents: 10001 } });
  expect(refused.status()).toBe(422);
  expect(await refused.json()).toEqual({ code: 'INSUFFICIENT_FUNDS' });
  expect(await (await request.get(demo.url + '/api/accounts')).json()).toEqual(seed);
  expect(readPostings(demo.dbPath)).toEqual([]);
  const exact = await request.post(url, { data: { requestId: 'limit', cents: 10000 } });
  expect(exact.status()).toBe(201);
});

test('Replay returns the same ID; changed amount with that ID is rejected', async ({ request, demo }) => {
  const url = demo.url + '/api/transfers';
  const data = { requestId: 'same-payment', cents: 3500 };
  const first = await request.post(url, { data });
  const replay = await request.post(url, { data });
  const conflict = await request.post(url, { data: { ...data, cents: 3600 } });
  expect([first.status(), replay.status(), conflict.status()]).toEqual([201, 200, 409]);
  const { id } = await first.json();
  expect(await replay.json()).toEqual({ id });
  expect(await conflict.json()).toEqual({ code: 'REQUEST_ID_CONFLICT' });
  expect(await (await request.get(demo.url + '/api/accounts')).json()).toEqual(after);
  expect(readPostings(demo.dbPath)).toEqual(expectedPostings(id));
});
