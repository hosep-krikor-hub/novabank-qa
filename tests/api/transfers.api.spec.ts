import { test, expect } from '../support/fixture.ts';
import { expectContract } from './contracts/schemas.ts';
import { INITIAL_BALANCES as initialBalances } from '../support/data.ts';
import { postingsFor, readLedger } from '../support/ledger.ts';

test.describe('Accounts API', () => {
  test('returns seeded balances in a stable JSON contract @smoke', async ({ api, demo }) => {
    const response = await api.accounts();

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/json');
    expect(response.headers()['cache-control']).toBe('no-store');
    const body = await response.json();
    expectContract('accounts', body);
    expect(body).toEqual(initialBalances);
  });

  test('returns 404 for an unknown API route', async ({ api, demo }) => {
    const response = await api.get('/api/unknown');
    expect(response.status()).toBe(404);
    const body = await response.json();
    expectContract('error', body);
    expect(body).toEqual({ code: 'NOT_FOUND' });
  });
});

test.describe('Transfer API', () => {
  test('moves money atomically and persists a balanced debit and credit @smoke', async ({ api, demo }) => {
    const response = await api.transfer({ requestId: 'transfer-001', cents: 3500 });

    expect(response.status()).toBe(201);
    const body = await response.json();
    expectContract('transfer', body);
    expect(body).toEqual({ id: expect.any(Number) });

    const balances = await api.accounts();
    expect(await balances.json()).toEqual([
      { id: 'everyday', cents: 6500 },
      { id: 'savings', cents: 6000 }
    ]);

    const ledger = readLedger(demo.dbPath);
    expect(ledger.transfers).toEqual([{ id: body.id, request_id: 'transfer-001', cents: 3500 }]);
    expect(ledger.postings).toEqual(postingsFor(body.id, 3500));
    expect(ledger.postings.reduce((sum, posting) => sum + posting.delta, 0)).toBe(0);
  });

  test('accepts a valid euro amount and converts it to cents', async ({ api, demo }) => {
    const response = await api.transfer({ requestId: 'euro-amount', euro: '12.34' });

    expect(response.status()).toBe(201);
    expect(readLedger(demo.dbPath).transfers).toEqual([
      { id: expect.any(Number), request_id: 'euro-amount', cents: 1234 }
    ]);
  });

  test('rejects insufficient funds without changing balances or creating ledger rows', async ({ api, demo }) => {
    const response = await api.transfer({ requestId: 'too-large', cents: 10001 });

    expect(response.status()).toBe(422);
    expect(await response.json()).toEqual({ code: 'INSUFFICIENT_FUNDS' });
    const accounts = await api.accounts();
    expect(await accounts.json()).toEqual(initialBalances);
    expect(readLedger(demo.dbPath)).toMatchObject({ transfers: [], postings: [] });
  });

  test('allows a transfer equal to the full available source balance', async ({ api, demo }) => {
    const response = await api.transfer({ requestId: 'exact-balance', cents: 10000 });

    expect(response.status()).toBe(201);
    const accounts = await api.accounts();
    expect(await accounts.json()).toEqual([
      { id: 'everyday', cents: 0 },
      { id: 'savings', cents: 12500 }
    ]);
  });

  test('replay with the same request ID returns the original transfer and creates no extra postings', async ({ api, demo }) => {
    const payload = { requestId: 'retry-safe', cents: 3500 };
    const first = await api.transfer(payload);
    const retry = await api.transfer(payload);

    expect(first.status()).toBe(201);
    expect(retry.status()).toBe(200);
    const firstBody = await first.json();
    expect(await retry.json()).toEqual(firstBody);
    const ledger = readLedger(demo.dbPath);
    expect(ledger.transfers).toHaveLength(1);
    expect(ledger.postings).toEqual(postingsFor(firstBody.id, 3500));
  });

  test('rejects reuse of a request ID with a different amount', async ({ api, demo }) => {
    const first = await api.transfer({ requestId: 'conflict-key', cents: 1000 });
    const conflict = await api.transfer({ requestId: 'conflict-key', cents: 2000 });

    expect(first.status()).toBe(201);
    expect(conflict.status()).toBe(409);
    expect(await conflict.json()).toEqual({ code: 'REQUEST_ID_CONFLICT' });
    expect(readLedger(demo.dbPath).transfers).toHaveLength(1);
  });

  test('rejects invalid IDs, amounts, and unsupported payload shapes', async ({ api, demo }) => {
    const invalidPayloads = [
      { requestId: '', cents: 100 },
      { requestId: 'has spaces', cents: 100 },
      { requestId: 'bad-amount', cents: 0 },
      { requestId: 'negative', cents: -1 },
      { requestId: 'fractional', cents: 1.5 },
      { requestId: 'too-large', cents: 10_000_000 },
      { requestId: 'missing-cents' },
      null
    ];

    for (const payload of invalidPayloads) {
      const response = await api.transfer(payload);
      expect(response.status(), JSON.stringify(payload)).toBe(400);
      expect(await response.json()).toEqual({ code: 'INVALID_INPUT' });
    }
    expect(readLedger(demo.dbPath)).toMatchObject({ transfers: [], postings: [] });
  });

  test('rejects invalid euro string formats', async ({ api, demo }) => {
    for (const [index, euro] of ['0', '0.00', '-1.00', '1.234', ' 1.00', '100000.00', 'abc'].entries()) {
      const response = await api.transfer({ requestId: `invalid-euro-${index}`, euro });
      expect(response.status(), `euro=${euro}`).toBe(400);
      expect(await response.json()).toEqual({ code: 'INVALID_INPUT' });
    }
    expect(readLedger(demo.dbPath).transfers).toHaveLength(0);
  });

  test('rejects a non-JSON content type', async ({ api, demo }) => {
    const response = await api.raw('{"requestId":"wrong-content-type","cents":100}', 'text/plain');

    expect(response.status()).toBe(415);
    expect(await response.json()).toEqual({ code: 'EXPECTED_JSON' });
  });

  test('returns a controlled error for malformed JSON', async ({ api, demo }) => {
    const response = await api.raw('{"requestId":', 'application/json');

    expect(response.status()).toBe(400);
    expect(await response.json()).toEqual({ code: 'INVALID_JSON' });
  });

  test('rejects a payload over the request size limit', async ({ api, demo }) => {
    const response = await api.transfer({ requestId: 'large-body', cents: 1, extra: 'x'.repeat(1200) });

    expect(response.status()).toBe(413);
    expect(await response.json()).toEqual({ code: 'PAYLOAD_TOO_LARGE' });
  });
});
