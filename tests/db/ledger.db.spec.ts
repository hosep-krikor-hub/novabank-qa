import { DatabaseSync } from 'node:sqlite';
import { test, expect } from '../support/fixture.ts';
import { readLedger } from '../support/ledger.ts';
import { INITIAL_BALANCES, TOTAL_CENTS, balancesAfter } from '../support/data.ts';

test.describe('Ledger reconciliation', () => {
  test('reconciles multiple bookings with SQL aggregates @db @regression', async ({ api, demo }) => {
    for (const [requestId, cents] of [['first', 1234], ['second', 2500], ['third', 101]] as const) {
      expect((await api.transfer({ requestId, cents })).status()).toBe(201);
    }
    const db = new DatabaseSync(demo.dbPath, { readOnly: true });
    try {
      const reconciliation = db.prepare(`
        SELECT a.id, a.cents, COALESCE(SUM(p.delta), 0) AS net
        FROM accounts a LEFT JOIN postings p ON p.account = a.id
        GROUP BY a.id ORDER BY a.id
      `).all();
      expect(reconciliation).toEqual([
        { id: 'everyday', cents: 6165, net: -3835 },
        { id: 'savings', cents: 6335, net: 3835 }
      ]);
      const invalid = db.prepare(`
        SELECT t.id FROM transfers t LEFT JOIN postings p ON p.transfer_id = t.id
        GROUP BY t.id HAVING COUNT(p.account) <> 2 OR SUM(p.delta) <> 0
          OR MIN(p.delta) <> -t.cents OR MAX(p.delta) <> t.cents
      `).all();
      expect(invalid).toEqual([]);
      expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
      expect(db.prepare('SELECT SUM(cents) AS total FROM accounts').get()).toEqual({ total: TOTAL_CENTS });
    } finally {
      db.close();
    }
  });

  test('concurrent identical requests produce one booking @db @reliability', async ({ api, demo }) => {
    const payload = { requestId: 'parallel-retry', cents: 1000 };
    const responses = await Promise.all(Array.from({ length: 5 }, () => api.transfer(payload)));
    expect(responses.map(r => r.status()).sort()).toEqual([200, 200, 200, 200, 201]);
    const bodies = await Promise.all(responses.map(r => r.json()));
    expect(new Set(bodies.map(b => b.id)).size).toBe(1);
    expect(readLedger(demo.dbPath)).toMatchObject({
      accounts: balancesAfter(1000), transfers: [{ request_id: 'parallel-retry', cents: 1000 }]
    });
    expect(readLedger(demo.dbPath).postings).toHaveLength(2);
  });

  test('competing debits never overdraw the source @db @reliability', async ({ api, demo }) => {
    const responses = await Promise.all(['a', 'b'].map(requestId =>
      api.transfer({ requestId, cents: 7000 })));
    expect(responses.map(r => r.status()).sort()).toEqual([201, 422]);
    const ledger = readLedger(demo.dbPath);
    expect(ledger.accounts).toEqual(balancesAfter(7000));
    expect(ledger.transfers).toHaveLength(1);
    expect(ledger.postings).toHaveLength(2);
  });

  test('failed transfer rolls back the full durable snapshot @db @smoke', async ({ api, demo }) => {
    const before = readLedger(demo.dbPath);
    expect(before.accounts).toEqual(INITIAL_BALANCES);
    expect((await api.transfer({ requestId: 'overdraw', cents: 10001 })).status()).toBe(422);
    expect(readLedger(demo.dbPath)).toEqual(before);
  });
});
