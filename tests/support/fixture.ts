import { test as base, expect } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startDemo } from '../../app/server.ts';

type Demo = { url: string; dbPath: string };

export const test = base.extend<{ demo: Demo }>({
  demo: async ({}, use) => {
    const dir = await mkdtemp(join(tmpdir(), 'novabank-qa-'));
    const dbPath = join(dir, 'ledger.sqlite');
    const server = await startDemo(dbPath);
    try {
      await use({ url: server.url, dbPath });
    } finally {
      await server.close();
      await rm(dir, { recursive: true, force: true });
    }
  }
});

export { expect };
