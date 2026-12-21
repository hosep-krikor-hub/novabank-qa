import { DatabaseSync } from 'node:sqlite';

export type Posting = {
  transfer_id: number;
  account: string;
  delta: number;
};

export function readLedger(dbPath: string) {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const accounts = db.prepare('SELECT id, cents FROM accounts ORDER BY id').all();
    const transfers = db.prepare('SELECT id, request_id, cents FROM transfers ORDER BY id').all();
    const postings = db.prepare(
      'SELECT transfer_id, account, delta FROM postings ORDER BY transfer_id, account'
    ).all() as unknown as Posting[];
    return { accounts, transfers, postings };
  } finally {
    db.close();
  }
}

export function postingsFor(transferId: number, cents: number): Posting[] {
  return [
    { transfer_id: transferId, account: 'everyday', delta: -cents },
    { transfer_id: transferId, account: 'savings', delta: cents }
  ];
}
