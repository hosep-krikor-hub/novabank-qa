import { createServer, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { openLedger, parseEuroCents, TransferError } from './ledger.ts';

function json(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

export async function startDemo(path: string, port = 0) {
  const ledger = openLedger(path);
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const server = createServer(async (req, res) => {
    try {
      if (req.method === 'GET' && req.url === '/') {
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Security-Policy': "default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'",
          'X-Content-Type-Options': 'nosniff'
        });
        res.end(html);
      } else if (req.method === 'GET' && req.url === '/client.js') {
        res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
        res.end(await readFile(new URL('./client.js', import.meta.url)));
      } else if (req.method === 'GET' && req.url === '/api/accounts') {
        json(res, 200, ledger.balances());
      } else if (req.method === 'POST' && req.url === '/api/transfers') {
        if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
          return json(res, 415, { code: 'EXPECTED_JSON' });
        }
        let raw = '';
        for await (const chunk of req.setEncoding('utf8')) {
          raw += chunk;
          if (Buffer.byteLength(raw, 'utf8') > 1024) throw new TransferError('PAYLOAD_TOO_LARGE', 413);
        }
        let data;
        try { data = JSON.parse(raw); } catch { throw new TransferError('INVALID_JSON'); }
        if (typeof data?.euro === 'string') data = { requestId: data.requestId, cents: parseEuroCents(data.euro) };
        const { status, id } = ledger.transfer(data);
        json(res, status, { id });
      } else {
        json(res, 404, { code: 'NOT_FOUND' });
      }
    } catch (error) {
      if (error instanceof TransferError) json(res, error.status, { code: error.code });
      else {
        console.error(error);
        json(res, 500, { code: 'INTERNAL_ERROR' });
      }
    }
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  }).catch((error: unknown) => { ledger.close(); throw error; });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected TCP address');
  return {
    url: 'http://127.0.0.1:' + address.port,
    close: async () => {
      try { await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve())); }
      finally { ledger.close(); }
    }
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const demo = await startDemo('demo.sqlite', 4173);
  console.log('Fictional NovaBank demo: ' + demo.url);
}
