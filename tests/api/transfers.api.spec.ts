import { test, expect } from '../support/fixture.ts';
import { postingsFor, readLedger } from '../support/ledger.ts';

const initialBalances = [
  { id: 'everyday', cents: 10000 },
  { id: 'savings', cents: 2500 }
];

test.describe('Accounts API', () => {
  test('returns seeded balances in a stable JSON contract', async ({ request, demo }) => {
    const response = await request.get(`${demo.url}/api/accounts`);

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/json');
    expect(response.headers()['cache-control']).toBe('no-store');
    await expect(response.json()).resolves.toEqual(initialBalances);
  });

  test('returns 404 for an unknown API route', async ({ request, demo }) => {
    const response = await request.get(`${demo.url}/api/unknown`);
    expect(response.status()).toBe(404);
    await expect(response.json()).resolves.toEqual({ code: 'NOT_FOUND' });
  });
});

test.describe('Transfer API', () => {
  test('moves money atomically and persists a balanced debit and credit', async ({ request, demo }) => {
    const response = await request.post(`${demo.url}/api/transfers`, {
      data: { requestId: 'transfer-001', cents: 3500 }
    });

    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body).toEqual({ id: expect.any(Number) });

    const balances = await request.get(`${demo.url}/api/accounts`);
    await expect(balances.json()).resolves.toEqual([
      { id: 'everyday', cents: 6500 },
      { id: 'savings', cents: 6000 }
    ]);

    const ledger = readLedger(demo.dbPath);
    expect(ledger.transfers).toEqual([{ id: body.id, request_id: 'transfer-001', cents: 3500 }]);
    expect(ledger.postings).toEqual(postingsFor(body.id, 3500));
    expect(ledger.postings.reduce((sum, posting) => sum + posting.delta, 0)).toBe(0);
  });

  test('accepts a valid euro amount and converts it to cents', async ({ request, demo }) => {
    const response = await request.post(`${demo.url}/api/transfers`, {
      data: { requestId: 'euro-amount', euro: '12.34' }
    });

    expect(response.status()).toBe(201);
    expect(readLedger(demo.dbPath).transfers).toEqual([
      { id: expect.any(Number), request_id: 'euro-amount', cents: 1234 }
    ]);
  });

  test('rejects insufficient funds without changing balances or creating ledger rows', async ({ request, demo }) => {
    const response = await request.post(`${demo.url}/api/transfers`, {
      data: { requestId: 'too-large', cents: 10001 }
    });

    expect(response.status()).toBe(422);
    await expect(response.json()).resolves.toEqual({ code: 'INSUFFICIENT_FUNDS' });
    const accounts = await request.get(`${demo.url}/api/accounts`);
    await expect(accounts.json()).resolves.toEqual(initialBalances);
    expect(readLedger(demo.dbPath)).toMatchObject({ transfers: [], postings: [] });
  });

  test('allows a transfer equal to the full available source balance', async ({ request, demo }) => {
    const response = await request.post(`${demo.url}/api/transfers`, {
      data: { requestId: 'exact-balance', cents: 10000 }
    });

    expect(response.status()).toBe(201);
    const accounts = await request.get(`${demo.url}/api/accounts`);
    await expect(accounts.json()).resolves.toEqual([
      { id: 'everyday', cents: 0 },
      { id: 'savings', cents: 12500 }
    ]);
  });

  test('replay with the same request ID returns the original transfer and creates no extra postings', async ({ request, demo }) => {
    const payload = { requestId: 'retry-safe', cents: 3500 };
    const first = await request.post(`${demo.url}/api/transfers`, { data: payload });
    const retry = await request.post(`${demo.url}/api/transfers`, { data: payload });

    expect(first.status()).toBe(201);
    expect(retry.status()).toBe(200);
    const firstBody = await first.json();
    await expect(retry.json()).resolves.toEqual(firstBody);
    const ledger = readLedger(demo.dbPath);
    expect(ledger.transfers).toHaveLength(1);
    expect(ledger.postings).toEqual(postingsFor(firstBody.id, 3500));
  });

  test('rejects reuse of a request ID with a different amount', async ({ request, demo }) => {
    const url = `${demo.url}/api/transfers`;
    const first = await request.post(url, { data: { requestId: 'conflict-key', cents: 1000 } });
    const conflict = await request.post(url, { data: { requestId: 'conflict-key', cents: 2000 } });

    expect(first.status()).toBe(201);
    expect(conflict.status()).toBe(409);
    await expect(conflict.json()).resolves.toEqual({ code: 'REQUEST_ID_CONFLICT' });
    expect(readLedger(demo.dbPath).transfers).toHaveLength(1);
  });

  test('rejects invalid IDs, amounts, and unsupported payload shapes', async ({ request, demo }) => {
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
      const response = await request.post(`${demo.url}/api/transfers`, { data: payload });
      expect(response.status(), JSON.stringify(payload)).toBe(400);
      await expect(response.json()).resolves.toEqual({ code: 'INVALID_INPUT' });
    }
    expect(readLedger(demo.dbPath)).toMatchObject({ transfers: [], postings: [] });
  });

  test('rejects invalid euro string formats', async ({ request, demo }) => {
    for (const euro of ['0', '0.00', '-1.00', '1.234', ' 1.00', '100000.00', 'abc']) {
      const response = await request.post(`${demo.url}/api/transfers`, {
        data: { requestId: `invalid-${Math.abs(euro.length)}-${encodeURIComponent(euro).replaceAll('%', '')}`, euro }
      });
      expect(response.status(), `euro=${euro}`).toBe(400);
      await expect(response.json()).resolves.toEqual({ code: 'INVALID_INPUT' });
    }
    expect(readLedger(demo.dbPath).transfers).toHaveLength(0);
  });

  test('rejects a non-JSON content type', async ({ request, demo }) => {
    const response = await request.post(`${demo.url}/api/transfers`, {
      data: '{"requestId":"wrong-content-type","cents":100}',
      headers: { 'content-type': 'text/plain' }
    });

    expect(response.status()).toBe(415);
    await expect(response.json()).resolves.toEqual({ code: 'EXPECTED_JSON' });
  });

  test('returns a controlled error for malformed JSON', async ({ request, demo }) => {
    const response = await request.post(`${demo.url}/api/transfers`, {
      data: '{"requestId":',
      headers: { 'content-type': 'application/json' }
    });

    expect(response.status()).toBe(400);
    await expect(response.json()).resolves.toEqual({ code: 'INVALID_JSON' });
  });

  test('rejects a payload over the request size limit', async ({ request, demo }) => {
    const response = await request.post(`${demo.url}/api/transfers`, {
      data: JSON.stringify({ requestId: 'large-body', cents: 1, extra: 'x'.repeat(1200) }),
      headers: { 'content-type': 'application/json' }
    });

    expect(response.status()).toBe(413);
    await expect(response.json()).resolves.toEqual({ code: 'PAYLOAD_TOO_LARGE' });
  });
});
