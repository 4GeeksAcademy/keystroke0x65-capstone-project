import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { sampleDataset } from '../src/data/sample-data.ts';
import { startSyncHub } from '../src/sync/sync-hub.ts';
import type { SyncEvent, SyncHub, SyncState } from '../src/sync/sync-hub.ts';
import { connectSync } from '../src/sync/sync-client.ts';

const root = fileURLToPath(new URL('..', import.meta.url));

async function post(url: string, body: unknown): Promise<Response> {
  return fetch(`${url}/api/run`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
}

describe('sync hub', () => {
  let hub: SyncHub;
  before(async () => { hub = await startSyncHub({ port: 0, root, dataset: sampleDataset, historyLimit: 5 }); });
  after(async () => { await hub.close(); });

  it('serves the dataset and an empty history', async () => {
    const state = await (await fetch(`${hub.url}/api/state`)).json() as SyncState;
    assert.equal(state.products.length, 16);
    assert.equal(state.carriers.length, 7);
    assert.equal(state.shipments.length, 16);
    assert.deepEqual(state.history, []);
  });

  it('runs a command and returns the event', async () => {
    const response = await post(hub.url, { input: 'report value', source: 'web', clientId: 'tab-1' });
    assert.equal(response.status, 200);
    const event = await response.json() as SyncEvent;
    assert.equal(event.source, 'web');
    assert.equal(event.clientId, 'tab-1');
    assert.equal(event.result.ok, true);
    assert.deepEqual(event.result.ok && event.result.data, { totalValueUSD: 52950 });
  });

  it('records failed commands too, so both sides see the error', async () => {
    const event = await (await post(hub.url, { input: 'nope', source: 'cli', clientId: 'cli-1' })).json() as SyncEvent;
    assert.equal(event.result.ok, false);
    assert.equal(hub.history().at(-1)?.id, event.id);
  });

  it('keeps only the most recent events', async () => {
    for (let i = 0; i < 7; i++) await post(hub.url, { input: 'report categories', source: 'web', clientId: 't' });
    const history = hub.history();
    assert.equal(history.length, 5);
    assert.ok(history.every((event, i) => i === 0 || event.id === history[i - 1].id + 1));
  });

  it('broadcasts events to subscribers', async () => {
    const client = await connectSync(hub.url, { source: 'cli' });
    assert.ok(client);
    const received = new Promise<SyncEvent>((resolve) => {
      const stop = client.subscribe((event) => { if (event.result.input === 'report distance') { stop(); resolve(event); } });
    });
    await new Promise((r) => setTimeout(r, 50));
    await post(hub.url, { input: 'report distance', source: 'web', clientId: 'tab-2' });
    const event = await received;
    assert.equal(event.source, 'web');
    assert.equal(event.result.ok && (event.result.data as { averageDistanceKm: number }).averageDistanceKm, 685.19);
  });

  it('lets a client run commands as its own source', async () => {
    const client = await connectSync(hub.url, { source: 'cli' });
    assert.ok(client);
    const event = await client.run('search sku shoe-blk-42');
    assert.equal(event.source, 'cli');
    assert.equal(event.clientId, client.clientId);
  });

  it('rejects malformed requests', async () => {
    assert.equal((await post(hub.url, 'not json')).status, 400);
    assert.equal((await post(hub.url, { input: 42, source: 'web', clientId: 'x' })).status, 400);
    assert.equal((await post(hub.url, { input: 'report value', source: 'robot', clientId: 'x' })).status, 400);
    assert.equal((await post(hub.url, { input: 'report value', source: 'web' })).status, 400);
    assert.equal((await post(hub.url, { input: 'x'.repeat(100_000), source: 'web', clientId: 'x' })).status, 413);
  });

  it('serves the page and source files only', async () => {
    const page = await fetch(`${hub.url}/`);
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-type') ?? '', /text\/html/);
    assert.equal((await fetch(`${hub.url}/src/utils/search.ts`)).status, 200);
    for (const blocked of ['/package.json', '/node_modules/typescript/package.json', '/src/../package.json', '/%2e%2e/%2e%2e/AGENTS.md', '/tests/sync.test.ts']) {
      assert.equal((await fetch(`${hub.url}${blocked}`)).status, 404, blocked);
    }
  });

  it('returns 404 for unknown API routes', async () => {
    assert.equal((await fetch(`${hub.url}/api/nope`)).status, 404);
  });
});

describe('connectSync', () => {
  it('returns null when nothing is listening', async () => {
    assert.equal(await connectSync('http://127.0.0.1:9', { source: 'cli', timeoutMs: 500 }), null);
  });
});
