import { test as base, expect } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startDemo } from '../app/server.ts';

export const test = base.extend<{ demo: { url: string; dbPath: string } }>({
  demo: async ({}, use) => {
    const dir = await mkdtemp(join(tmpdir(), 'novabank-qa-'));
    const dbPath = join(dir, 'ledger.sqlite');
    try {
      const demo = await startDemo(dbPath);
      try { await use({ url: demo.url, dbPath }); }
      finally { await demo.close(); }
    } finally { await rm(dir, { recursive: true, force: true }); }
  }
});
export { expect };
