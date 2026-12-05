import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sampleDataset } from '../src/data/sample-data.ts';
import { startSyncHub } from '../src/sync/sync-hub.ts';
import type { SyncHub } from '../src/sync/sync-hub.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const entry = fileURLToPath(new URL('../src/cli/main.ts', import.meta.url));
const OFFLINE_URL = 'http://127.0.0.1:9';
const BANNER_MARKER = 'B A C K O F F I C E';

interface RunResult { code: number | null; stdout: string; stderr: string }

function startCli(args: string[]): ChildProcessWithoutNullStreams {
  return spawn(process.execPath, [entry, ...args], { cwd: root, env: { ...process.env, NO_COLOR: '1', TRACKFLOW_SYNC_URL: OFFLINE_URL } });
}

function runCli(args: string[], stdin = ''): Promise<RunResult> {
  return new Promise((resolve) => {
    const child = startCli(args);
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('close', (code) => resolve({ code, stdout, stderr }));
    child.stdin.end(stdin);
  });
}

function waitFor(read: () => string, pattern: RegExp, timeoutMs = 5000): Promise<void> {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const tick = (): void => {
      if (pattern.test(read())) return resolve();
      if (Date.now() - started > timeoutMs) return reject(new Error(`Timed out waiting for ${pattern}. Output so far:\n${read()}`));
      setTimeout(tick, 25);
    };
    tick();
  });
}

const count = (text: string, needle: string): number => text.split(needle).length - 1;

describe('CLI one-shot mode', () => {
  it('runs a command from arguments without the banner', async () => {
    const result = await runCli(['--offline', 'report', 'categories']);
    assert.equal(result.code, 0, result.stderr);
    assert.match(result.stdout, /Fashion\s+4/);
    assert.equal(count(result.stdout, BANNER_MARKER), 0);
  });
  it('keeps multi-word arguments together', async () => {
    const result = await runCli(['--offline', 'inventory', '--warehouse', 'Los Angeles', '--category', 'Electronics']);
    assert.equal(result.code, 0, result.stderr);
    assert.match(result.stdout, /PHONE-PIX-8/);
    assert.doesNotMatch(result.stdout, /LAPTOP-DELL-15/);
  });
  it('prints a table for products', async () => {
    const result = await runCli(['--offline', 'inventory', '--low-stock']);
    assert.match(result.stdout, /SKU\s+Name\s+Category/);
    assert.match(result.stdout, /5 products/);
  });
  it('prints the carrier comparison with the best carrier', async () => {
    const result = await runCli(['--offline', 'compare', 'SH-2024-8821']);
    assert.equal(result.code, 0, result.stderr);
    assert.match(result.stdout, /Best carrier: UPS/);
    assert.match(result.stdout, /30\.89/);
  });
  it('exits 2 with a message for an unknown command', async () => {
    const result = await runCli(['--offline', 'frobnicate']);
    assert.equal(result.code, 2);
    assert.match(result.stderr, /Unknown command "frobnicate"/);
  });
  it('exits 1 when a command fails at runtime', async () => {
    const result = await runCli(['--offline', 'compare', 'SH-0000']);
    assert.equal(result.code, 1);
    assert.match(result.stderr, /No shipment with ID "SH-0000"/);
  });
  it('prints help with --help', async () => {
    const result = await runCli(['--help']);
    assert.equal(result.code, 0);
    assert.match(result.stdout, /inventory/);
    assert.match(result.stdout, /compare/);
  });
  it('prints command help with "help <command>"', async () => {
    const result = await runCli(['--offline', 'help', 'report']);
    assert.equal(result.code, 0);
    assert.match(result.stdout, /report top --n 3/);
  });
  it('prints the shortest, average and longest shipment distance', async () => {
    const result = await runCli(['--offline', 'report', 'distance']);
    assert.equal(result.code, 0, result.stderr);
    assert.match(result.stdout, /Shortest\s+8 km\s+SH-2024-8830/);
    assert.match(result.stdout, /Average\s+685\.19 km/);
    assert.match(result.stdout, /Longest\s+4500 km\s+SH-2024-8836/);
  });
  it('notes on stderr when the page is not running', async () => {
    const result = await runCli(['report', 'value']);
    assert.equal(result.code, 0);
    assert.match(result.stderr, /ran locally/i);
    assert.match(result.stdout, /52,950/);
  });
});

describe('CLI interactive mode', () => {
  it('shows the banner and instructions once, then runs commands until exit', async () => {
    const result = await runCli(['--offline'], 'help\nreport value\ninventory --warehouse Zaragoza\nexit\n');
    assert.equal(result.code, 0, result.stderr);
    assert.equal(count(result.stdout, BANNER_MARKER), 1);
    assert.match(result.stdout, /GET STARTED/);
    assert.match(result.stdout, /52,950/);
    assert.match(result.stdout, /SNEAK-WHT-40/);
  });
  it('keeps running after a failed command', async () => {
    const result = await runCli(['--offline'], 'nope\nreport value\nexit\n');
    assert.equal(result.code, 0);
    assert.match(result.stdout + result.stderr, /Unknown command "nope"/);
    assert.match(result.stdout, /52,950/);
  });
  it('clears the screen with "clear" without reprinting the banner', async () => {
    const result = await runCli(['--offline'], 'clear\nexit\n');
    assert.equal(count(result.stdout, BANNER_MARKER), 1);
  });
  it('explains how to see results on the page in the startup guide', async () => {
    const result = await runCli(['--offline'], 'exit\n');
    assert.match(result.stdout, /npm start/);
    assert.match(result.stdout, /http:\/\/localhost:3000/);
  });
  it('lists numbered quick picks with the panel each one updates', async () => {
    const result = await runCli(['--offline'], 'exit\n');
    assert.match(result.stdout, /QUICK PICKS/);
    assert.match(result.stdout, /\b1\s+inventory --low-stock\b.*Inventory/);
    assert.match(result.stdout, /\b3\s+compare SH-2024-8821\b.*Carriers/);
  });
  it('runs a quick pick when its number is typed', async () => {
    const result = await runCli(['--offline'], '1\nexit\n');
    assert.match(result.stdout, /> inventory --low-stock/);
    assert.match(result.stdout, /SNEAK-WHT-40/);
    assert.match(result.stdout, /LAPTOP-DELL-15/);
  });
  it('explains an out-of-range quick pick number', async () => {
    const result = await runCli(['--offline'], '99\nreport value\nexit\n');
    assert.match(result.stdout + result.stderr, /No quick pick 99/);
    assert.match(result.stdout, /52,950/);
  });
  it('says it is offline when no page is running', async () => {
    const result = await runCli([], 'exit\n');
    assert.match(result.stdout, /offline/i);
  });
});

describe('CLI and page stay in sync', () => {
  let hub: SyncHub;
  before(async () => { hub = await startSyncHub({ port: 0, root, dataset: sampleDataset }); });
  after(async () => { await hub.close(); });

  it('sends one-shot commands to the page', async () => {
    const result = await runCli(['--url', hub.url, 'report', 'distance']);
    assert.equal(result.code, 0, result.stderr);
    const last = hub.history().at(-1);
    assert.equal(last?.source, 'cli');
    assert.equal(last?.result.input, 'report distance');
  });

  it('prints commands run on the page while the CLI is open', async () => {
    const child = startCli(['--url', hub.url]);
    let stdout = '';
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    try {
      await waitFor(() => stdout, /synced with the page/i);
      await fetch(`${hub.url}/api/run`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ input: 'search sku MUG-CER-350', source: 'web', clientId: 'tab' }) });
      await waitFor(() => stdout, /\[page\] search sku MUG-CER-350/);
      assert.match(stdout, /Ceramic Mug 350ml/);
    } finally {
      child.stdin.end('exit\n');
      await new Promise((resolve) => child.on('close', resolve));
    }
  });

  it('sends the full command, not the number, when a quick pick runs', async () => {
    const result = await runCli(['--url', hub.url], '4\nexit\n');
    assert.equal(result.code, 0, result.stderr);
    const last = hub.history().at(-1);
    assert.equal(last?.source, 'cli');
    assert.equal(last?.result.input, 'report value');
  });

  it('shows earlier page and CLI actions with "history"', async () => {
    const result = await runCli(['--url', hub.url], 'history\nexit\n');
    assert.match(result.stdout, /search sku MUG-CER-350/);
    assert.match(result.stdout, /report distance/);
  });
});
