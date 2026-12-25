import { test as base } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startDemo } from '../../app/server.ts';
import { NovaBankClient } from '../api/clients/NovaBankClient.ts';
import { TransferPage } from '../pages/TransferPage.ts';

type Demo = { url: string; dbPath: string };

export const test = base.extend<{
  demo: Demo;
  api: NovaBankClient;
  transferPage: TransferPage;
}>({
  demo: async ({}, use) => {
    const dir = await mkdtemp(join(tmpdir(), 'novabank-qa-'));
    const dbPath = join(dir, 'ledger.sqlite');
    try {
      const server = await startDemo(dbPath);
      try {
        await use({ url: server.url, dbPath });
      } finally {
        await server.close();
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  },
  api: async ({ request, demo }, use) => {
    await use(new NovaBankClient(request, demo.url));
  },
  transferPage: async ({ page, demo }, use) => {
    await use(new TransferPage(page));
  }
});

export { expect };
