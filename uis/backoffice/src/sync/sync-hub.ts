// Local sync hub: serves the backoffice page, runs commands from the page and the CLI
// through the same command registry, and broadcasts every result to all connected
// clients over Server-Sent Events so both views always show the same activity.
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { CommandResult, Dataset } from '../commands/types.ts';
import { MAX_INPUT_LENGTH, runCommand } from '../commands/run.ts';

export type SyncSource = 'cli' | 'web';

export interface SyncEvent {
  id: number;
  source: SyncSource;
  clientId: string;
  at: string;
  result: CommandResult;
}

export interface SyncState extends Dataset {
  history: SyncEvent[];
}

export interface SyncHubOptions {
  root: string;
  dataset: Dataset;
  port?: number;
  host?: string;
  historyLimit?: number;
}

export interface SyncHub {
  url: string;
  history(): SyncEvent[];
  close(): Promise<void>;
}

const MAX_BODY_BYTES = 64 * 1024;
const MAX_CLIENT_ID_LENGTH = 100;
const HEARTBEAT_MS = 15_000;
const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.ts': 'text/plain; charset=utf-8',
};

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function startSyncHub(options: SyncHubOptions): Promise<SyncHub> {
  const { root, dataset, port = 3000, host = '127.0.0.1', historyLimit = 100 } = options;
  const srcDir = path.resolve(root, 'src');
  const indexFile = path.resolve(root, 'index.html');
  const subscribers = new Set<ServerResponse>();
  let history: SyncEvent[] = [];
  let nextId = 1;

  function broadcast(event: SyncEvent): void {
    const frame = `data: ${JSON.stringify(event)}\n\n`;
    for (const subscriber of subscribers) subscriber.write(frame);
  }

  function record(input: string, source: SyncSource, clientId: string): SyncEvent {
    const event: SyncEvent = { id: nextId++, source, clientId, at: new Date().toISOString(), result: runCommand(input, dataset) };
    history = [...history, event].slice(-historyLimit);
    broadcast(event);
    return event;
  }

  async function handleRun(request: IncomingMessage, response: ServerResponse): Promise<void> {
    if (!(request.headers['content-type'] ?? '').startsWith('application/json')) {
      throw new HttpError(415, 'Content-Type must be application/json');
    }
    const body = parseRunBody(await readBody(request));
    sendJson(response, 200, record(body.input, body.source, body.clientId));
  }

  function handleEvents(request: IncomingMessage, response: ServerResponse): void {
    response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
    response.write('retry: 2000\n\n');
    subscribers.add(response);
    request.on('close', () => subscribers.delete(response));
  }

  async function handleStatic(pathname: string, response: ServerResponse): Promise<void> {
    const file = resolveStaticFile(pathname, srcDir, indexFile);
    const contentType = file && CONTENT_TYPES[path.extname(file)];
    if (!file || !contentType) throw new HttpError(404, 'Not found');
    let content: Buffer;
    try {
      content = await readFile(file);
    } catch {
      throw new HttpError(404, 'Not found');
    }
    response.writeHead(200, { 'content-type': contentType, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    response.end(content);
  }

  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    const route = `${request.method} ${pathname}`;

    const handled: Promise<void> | void =
      route === 'GET /api/state' ? sendJson(response, 200, { ...dataset, history } satisfies SyncState)
      : route === 'GET /api/events' ? handleEvents(request, response)
      : route === 'POST /api/run' ? handleRun(request, response)
      : pathname.startsWith('/api/') ? Promise.reject(new HttpError(404, 'Not found'))
      : request.method === 'GET' ? handleStatic(pathname, response)
      : Promise.reject(new HttpError(405, 'Method not allowed'));

    Promise.resolve(handled).catch((error: unknown) => {
      const status = error instanceof HttpError ? error.status : 500;
      if (!response.headersSent) sendJson(response, status, { error: error instanceof HttpError ? error.message : 'Internal error' });
      else response.end();
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve());
  });

  const heartbeat = setInterval(() => {
    for (const subscriber of subscribers) subscriber.write(': ping\n\n');
  }, HEARTBEAT_MS);
  heartbeat.unref();

  const address = server.address() as AddressInfo;
  return {
    url: `http://${host}:${address.port}`,
    history: () => history,
    close: () => new Promise<void>((resolve) => {
      clearInterval(heartbeat);
      for (const subscriber of subscribers) subscriber.end();
      subscribers.clear();
      server.close(() => resolve());
      server.closeAllConnections();
    }),
  };
}

// Only index.html and files inside src/ are public; everything else is a 404.
function resolveStaticFile(pathname: string, srcDir: string, indexFile: string): string | null {
  if (pathname === '/' || pathname === '/index.html') return indexFile;
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const file = path.resolve(srcDir, '..', `.${decoded}`);
  return file.startsWith(srcDir + path.sep) ? file : null;
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    request.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new HttpError(413, `Request body is larger than ${MAX_BODY_BYTES} bytes`));
        request.resume();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    request.on('error', reject);
  });
}

// The request body is untrusted: check its shape before anything uses it.
function parseRunBody(text: string): { input: string; source: SyncSource; clientId: string } {
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new HttpError(400, 'Body must be JSON');
  }
  if (typeof body !== 'object' || body === null) throw new HttpError(400, 'Body must be a JSON object');
  const { input, source, clientId } = body as Record<string, unknown>;
  if (typeof input !== 'string') throw new HttpError(400, '"input" must be a string');
  if (input.length > MAX_INPUT_LENGTH) throw new HttpError(413, `"input" is longer than ${MAX_INPUT_LENGTH} characters`);
  if (source !== 'cli' && source !== 'web') throw new HttpError(400, '"source" must be "cli" or "web"');
  if (typeof clientId !== 'string' || clientId.length === 0 || clientId.length > MAX_CLIENT_ID_LENGTH) {
    throw new HttpError(400, `"clientId" must be a string of 1-${MAX_CLIENT_ID_LENGTH} characters`);
  }
  return { input, source, clientId };
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  response.end(JSON.stringify(body));
}
