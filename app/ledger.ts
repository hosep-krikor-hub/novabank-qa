import { DatabaseSync } from 'node:sqlite';

export class TransferError extends Error {
  code: string;
  status: number;
  constructor(code: string, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

export function parseEuroCents(raw: string): number | undefined {
  if (!/^\d{1,5}(?:\.\d{1,2})?$/.test(raw) || raw !== raw.trim()) return;
  const [whole, fraction = ''] = raw.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return cents > 0 ? cents : undefined;
}

export function openLedger(path: string) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, cents INTEGER NOT NULL CHECK(cents >= 0)) STRICT;
    CREATE TABLE IF NOT EXISTS transfers (id INTEGER PRIMARY KEY, request_id TEXT UNIQUE NOT NULL, cents INTEGER NOT NULL CHECK(cents > 0)) STRICT;
    CREATE TABLE IF NOT EXISTS postings (
      transfer_id INTEGER NOT NULL REFERENCES transfers(id), account TEXT NOT NULL REFERENCES accounts(id),
      delta INTEGER NOT NULL, PRIMARY KEY (transfer_id, account)
    ) STRICT;
    INSERT OR IGNORE INTO accounts VALUES ('everyday', 10000), ('savings', 2500);
  `);
  const balances = db.prepare('SELECT id, cents FROM accounts ORDER BY id');
  const lookup = db.prepare('SELECT id, cents FROM transfers WHERE request_id = ?');
  const insert = db.prepare('INSERT INTO transfers (request_id, cents) VALUES (?, ?)');
  const debit = db.prepare("UPDATE accounts SET cents = cents - ? WHERE id = 'everyday' AND cents >= ?");
  const credit = db.prepare("UPDATE accounts SET cents = cents + ? WHERE id = 'savings'");
  const post = db.prepare('INSERT INTO postings VALUES (?, ?, ?)');
  function transfer(input: unknown) {
    if (typeof input !== 'object' || input === null) throw new TransferError('INVALID_INPUT');
    const { requestId, cents } = input as Record<string, unknown>;
    if (typeof requestId !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(requestId)
        || typeof cents !== 'number' || !Number.isSafeInteger(cents) || cents < 1 || cents > 9_999_999) {
      throw new TransferError('INVALID_INPUT');
    }
    db.exec('BEGIN IMMEDIATE');
    try {
      const prior = lookup.get(requestId);
      if (prior) {
        if (prior.cents !== cents) throw new TransferError('REQUEST_ID_CONFLICT', 409);
        db.exec('COMMIT');
        return { status: 200, id: Number(prior.id) };
      }
      if (debit.run(cents, cents).changes !== 1) throw new TransferError('INSUFFICIENT_FUNDS', 422);
      if (credit.run(cents).changes !== 1) throw new Error('Missing savings account');
      const id = Number(insert.run(requestId, cents).lastInsertRowid);
      post.run(id, 'everyday', -cents);
      post.run(id, 'savings', cents);
      db.exec('COMMIT');
      return { status: 201, id };
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  return { balances: () => balances.all(), transfer, close: () => db.close() };
}
