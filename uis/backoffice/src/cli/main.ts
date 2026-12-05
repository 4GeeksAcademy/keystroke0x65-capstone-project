// TrackFlow backoffice CLI.
//   npm run cli                      interactive console (banner + instructions, synced with the page)
//   npm run cli -- report categories run one command and exit
import { createInterface } from 'node:readline';
import type { CommandResult } from '../commands/types.ts';
import { commandNames } from '../commands/registry.ts';
import { runCommand } from '../commands/run.ts';
import { joinTokens, tokenize } from '../commands/tokenize.ts';
import { sampleDataset } from '../data/sample-data.ts';
import { connectSync } from '../sync/sync-client.ts';
import type { SyncClient } from '../sync/sync-client.ts';
import type { SyncEvent } from '../sync/sync-hub.ts';
import { renderBanner } from './banner.ts';
import { formatFailure, formatResult } from './format.ts';
import { QUICK_PICKS, quickPickFor, renderCommandHelp, renderInstructions, renderUsage, SESSION_COMMANDS } from './help.ts';
import { createStyle } from './style.ts';

const DEFAULT_SYNC_URL = 'http://127.0.0.1:3000';
const PROMPT = 'trackflow> ';
const EXIT_OK = 0;
const EXIT_RUNTIME = 1;
const EXIT_USAGE = 2;

const style = createStyle(process.stdout, process.env);
const errStyle = createStyle(process.stderr, process.env);

interface Options {
  url: string;
  offline: boolean;
  help: boolean;
  command: string[];
}

function parseOptions(argv: string[]): Options {
  const options: Options = { url: process.env.TRACKFLOW_SYNC_URL ?? DEFAULT_SYNC_URL, offline: false, help: false, command: [] };
  let i = 0;
  for (; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--offline') options.offline = true;
    else if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg === '--url') options.url = argv[++i] ?? options.url;
    else if (arg.startsWith('--url=')) options.url = arg.slice('--url='.length);
    else break;
  }
  options.command = argv.slice(i);
  return options;
}

function exitCodeFor(result: CommandResult): number {
  if (result.ok) return EXIT_OK;
  return result.errorType === 'usage' ? EXIT_USAGE : EXIT_RUNTIME;
}

function sourceLabel(event: SyncEvent): string {
  return event.source === 'web' ? '[page]' : '[cli]';
}

function syncStatusLine(client: SyncClient | null, options: Options): string {
  if (client) return style.green(`* Synced with the page at ${client.url}: results show up in both places.`);
  if (options.offline) return style.dim('o Offline mode: commands run locally and are not shared with the page.');
  return style.dim(`o Offline: no page running at ${options.url}. Start it with "npm start" to sync; commands still run locally.`);
}

function printHelp(args: string[]): number {
  if (args.length === 0) {
    console.log(renderInstructions(style));
    return EXIT_OK;
  }
  const text = renderCommandHelp(args[0], style);
  if (text === null) {
    console.error(`${errStyle.red('Error:')} No command "${args[0]}". Type "help" to see them all.`);
    return EXIT_USAGE;
  }
  console.log(text);
  return EXIT_OK;
}

function renderHistory(events: SyncEvent[]): string {
  if (events.length === 0) return style.dim('No actions yet.');
  return events.map((event) => {
    const time = new Date(event.at).toLocaleTimeString();
    const mark = event.result.ok ? style.green('ok ') : style.red('err');
    return `  ${style.dim(time)} ${sourceLabel(event).padEnd(6)} ${mark} ${event.result.input || '(blank)'}`;
  }).join('\n');
}

// Runs through the hub when connected (so the page sees it), otherwise locally.
async function execute(input: string, client: SyncClient | null): Promise<{ result: CommandResult; synced: boolean }> {
  if (client) {
    try {
      return { result: (await client.run(input)).result, synced: true };
    } catch {
      // Hub went away mid-session: fall through to a local run.
    }
  }
  return { result: runCommand(input, sampleDataset), synced: false };
}

async function runOnce(options: Options): Promise<number> {
  const [first, ...rest] = options.command;
  if (first.toLowerCase() === 'help') return printHelp(rest);

  const client = options.offline ? null : await connectSync(options.url, { source: 'cli', timeoutMs: 800 });

  if (first.toLowerCase() === 'history') {
    if (!client) {
      console.error(`${errStyle.red('Error:')} History lives in the page's sync process, which is not running at ${options.url}.`);
      return EXIT_RUNTIME;
    }
    console.log(renderHistory((await client.state()).history));
    return EXIT_OK;
  }

  const { result, synced } = await execute(joinTokens(options.command), client);
  if (!synced && !options.offline) console.error(errStyle.dim(`(No page running at ${options.url}; ran locally. Start it with "npm start" to sync.)`));
  if (result.ok) console.log(formatResult(result, style));
  else console.error(formatFailure(result, errStyle));
  return exitCodeFor(result);
}

async function runInteractive(options: Options): Promise<number> {
  const names = [...commandNames(), ...SESSION_COMMANDS.map(([name]) => name.split(' ')[0])];
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: style.red(PROMPT),
    historySize: 200,
    completer: (line: string): [string[], string] => {
      const hits = names.filter((name) => name.startsWith(line.trim().toLowerCase()));
      return [hits.length > 0 ? hits : names, line];
    },
  });

  // Mutable session state lives in one object so callbacks and the main flow share it.
  const session: { client: SyncClient | null; stopListening: (() => void) | null; closed: boolean; exiting: boolean } = {
    client: null,
    stopListening: null,
    closed: false,
    exiting: false,
  };

  // Prints above the prompt without mangling what the user is typing.
  function printAbove(text: string): void {
    if (process.stdout.isTTY) process.stdout.write('\r\x1b[K');
    console.log(text);
    if (!session.closed) rl.prompt(true);
  }

  function attach(next: SyncClient): void {
    session.client = next;
    session.stopListening = next.subscribe(
      (event) => {
        if (event.clientId === next.clientId) return;
        printAbove(`${style.yellow(`${sourceLabel(event)} ${event.result.input}`)}\n${formatResult(event.result, style)}\n`);
      },
      () => {
        session.client = null;
        session.stopListening = null;
        printAbove(style.dim('o Lost the connection to the page; running locally until it is back.'));
      },
    );
  }

  async function reconnectIfNeeded(): Promise<void> {
    if (session.client || options.offline) return;
    const next = await connectSync(options.url, { source: 'cli', timeoutMs: 300 });
    if (next) {
      attach(next);
      console.log(syncStatusLine(next, options));
    }
  }

  async function start(): Promise<void> {
    console.log(renderBanner(style));
    if (!options.offline) {
      const initial = await connectSync(options.url, { source: 'cli', timeoutMs: 800 });
      if (initial) attach(initial);
    }
    console.log(syncStatusLine(session.client, options));
    console.log('');
    console.log(renderInstructions(style));
  }

  async function handle(line: string): Promise<void> {
    let trimmed = line.trim();
    if (trimmed === '') return;

    const pick = quickPickFor(trimmed);
    if (pick === undefined) {
      console.log(`${style.red('Error:')} No quick pick ${trimmed}. Pick 1-${QUICK_PICKS.length}, or type "help".\n`);
      return;
    }
    if (pick) {
      trimmed = pick.input;
      console.log(style.dim(`> ${trimmed}`));
    }

    let tokens: string[];
    try {
      tokens = tokenize(trimmed);
    } catch {
      tokens = [trimmed];
    }
    const word = tokens[0].toLowerCase();

    if (word === 'exit' || word === 'quit') {
      session.exiting = true;
      rl.close();
      return;
    }
    if (word === 'clear') {
      if (process.stdout.isTTY) process.stdout.write('\x1b[2J\x1b[H');
      return;
    }
    if (word === 'help') {
      printHelp(tokens.slice(1));
      return;
    }

    await reconnectIfNeeded();

    if (word === 'history') {
      const { client } = session;
      console.log(client ? renderHistory((await client.state()).history) : style.dim('History lives in the page\'s sync process. Start it with "npm start".'));
      return;
    }

    const { result } = await execute(trimmed, session.client);
    console.log(`${formatResult(result, style)}\n`);
  }

  // Listeners go on before any await so no early input is lost. Startup and every line
  // run one at a time, in order, even when input is pasted or piped in quickly.
  const closedPromise = new Promise<void>((resolve) => rl.on('close', () => {
    session.closed = true;
    resolve();
  }));
  let queue: Promise<void> = start().then(() => { if (!session.closed) rl.prompt(); });
  rl.on('line', (line) => {
    queue = queue.then(async () => {
      if (session.exiting) return;
      try {
        await handle(line);
      } catch (error) {
        console.error(`${errStyle.red('Error:')} ${(error as Error).message}`);
      }
      if (!session.closed) rl.prompt();
    });
  });
  rl.on('SIGINT', () => {
    session.exiting = true;
    rl.close();
  });

  await closedPromise;
  await queue;
  session.stopListening?.();
  console.log(style.dim('Bye.'));
  return EXIT_OK;
}

async function main(): Promise<void> {
  const options = parseOptions(process.argv.slice(2));
  if (options.help) {
    console.log(renderUsage(style));
    process.exit(EXIT_OK);
  }
  const code = options.command.length > 0 ? await runOnce(options) : await runInteractive(options);
  process.exit(code);
}

await main();
