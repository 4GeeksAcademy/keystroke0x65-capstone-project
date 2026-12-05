// Node-side client for the sync hub, used by the CLI.
import type { SyncEvent, SyncSource, SyncState } from './sync-hub.ts';

export interface SyncClient {
  url: string;
  clientId: string;
  state(): Promise<SyncState>;
  run(input: string): Promise<SyncEvent>;
  // Calls onEvent for every broadcast; returns a function that stops listening.
  subscribe(onEvent: (event: SyncEvent) => void, onDisconnect?: () => void): () => void;
}

export interface ConnectOptions {
  source: SyncSource;
  timeoutMs?: number;
}

// Returns null when no hub answers at the URL, so callers can fall back to offline mode.
export async function connectSync(url: string, options: ConnectOptions): Promise<SyncClient | null> {
  const baseUrl = url.replace(/\/+$/, '');
  const clientId = `${options.source}-${Math.random().toString(36).slice(2, 10)}`;

  async function state(): Promise<SyncState> {
    const response = await fetch(`${baseUrl}/api/state`, { signal: AbortSignal.timeout(options.timeoutMs ?? 1500) });
    if (!response.ok) throw new Error(`Sync hub answered ${response.status}`);
    const body: unknown = await response.json();
    if (!isRecord(body) || !Array.isArray(body.history)) throw new Error('Sync hub sent an unexpected state');
    return body as unknown as SyncState;
  }

  try {
    await state();
  } catch {
    return null;
  }

  return {
    url: baseUrl,
    clientId,
    state,
    async run(input: string): Promise<SyncEvent> {
      const response = await fetch(`${baseUrl}/api/run`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ input, source: options.source, clientId }),
      });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(isRecord(body) && typeof body.error === 'string' ? body.error : `Sync hub answered ${response.status}`);
      if (!isSyncEvent(body)) throw new Error('Sync hub sent an unexpected event');
      return body;
    },
    subscribe(onEvent, onDisconnect) {
      const controller = new AbortController();
      void listen(`${baseUrl}/api/events`, controller.signal, onEvent).then(
        () => { if (!controller.signal.aborted) onDisconnect?.(); },
        () => { if (!controller.signal.aborted) onDisconnect?.(); },
      );
      return () => controller.abort();
    },
  };
}

async function listen(url: string, signal: AbortSignal, onEvent: (event: SyncEvent) => void): Promise<void> {
  const response = await fetch(url, { signal, headers: { accept: 'text/event-stream' } });
  if (!response.ok || !response.body) throw new Error(`Event stream answered ${response.status}`);
  const decoder = new TextDecoder();
  let buffer = '';

  for await (const chunk of response.body) {
    buffer += decoder.decode(chunk, { stream: true });
    let boundary = buffer.indexOf('\n\n');
    while (boundary !== -1) {
      const frame = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      const event = parseFrame(frame);
      if (event) onEvent(event);
      boundary = buffer.indexOf('\n\n');
    }
  }
}

function parseFrame(frame: string): SyncEvent | null {
  const data = frame.split('\n').filter((line) => line.startsWith('data:')).map((line) => line.slice(5).trimStart()).join('\n');
  if (!data) return null;
  try {
    const parsed: unknown = JSON.parse(data);
    return isSyncEvent(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isSyncEvent(value: unknown): value is SyncEvent {
  return isRecord(value) && typeof value.id === 'number' && (value.source === 'cli' || value.source === 'web')
    && typeof value.clientId === 'string' && isRecord(value.result) && typeof value.result.ok === 'boolean';
}
