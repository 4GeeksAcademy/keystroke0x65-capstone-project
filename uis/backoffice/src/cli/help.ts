import { commandNames, findCommand } from '../commands/registry.ts';
import type { Style } from './style.ts';

export const SESSION_COMMANDS: ReadonlyArray<[string, string]> = [
  ['help [command]', 'all commands, or usage and examples for one'],
  ['history', 'recent actions from this CLI and the page'],
  ['clear', 'clear the screen'],
  ['exit', 'quit (Ctrl+C also works)'],
];

export interface QuickPick {
  input: string;
  what: string;
  panel: string;
}

// Numbered shortcuts: typing the number runs the command. Each one lands in a page panel.
export const QUICK_PICKS: ReadonlyArray<QuickPick> = [
  { input: 'inventory --low-stock', what: 'Products that need restocking', panel: 'Inventory' },
  { input: 'search sku SHOE-BLK-42', what: 'Look up one product', panel: 'Search' },
  { input: 'compare SH-2024-8821', what: 'Best carrier for a shipment', panel: 'Carriers' },
  { input: 'report value', what: 'Total value of all stock', panel: 'Reports' },
  { input: 'report top --n 3', what: 'Most-used carriers', panel: 'Reports' },
  { input: 'validate carrier CAR-SEUR', what: 'Check a record against the rules', panel: 'Validation' },
];

// "3" -> the third quick pick; null when the text is not a number.
export function quickPickFor(text: string): QuickPick | undefined | null {
  if (!/^\d+$/.test(text)) return null;
  return QUICK_PICKS[Number(text) - 1];
}

export function renderInstructions(style: Style): string {
  const inputWidth = Math.max(...QUICK_PICKS.map((pick) => pick.input.length)) + 3;
  const whatWidth = Math.max(...QUICK_PICKS.map((pick) => pick.what.length)) + 3;
  const lines = [
    style.bold('GET STARTED'),
    `  1. In another terminal run ${style.yellow('npm start')}, then open ${style.yellow('http://localhost:3000')}`,
    '  2. Type a number from QUICK PICKS below and press Enter',
    '  3. The result prints here and shows up on the page at the same moment',
    '',
    `${style.bold('QUICK PICKS')}  ${style.dim('type the number, or the command itself')}`,
    ...QUICK_PICKS.map((pick, i) => `  ${style.yellow(String(i + 1))}  ${pick.input.padEnd(inputWidth)}${pick.what.padEnd(whatWidth)}${style.dim(`-> ${pick.panel}`)}`),
    '',
    `${style.bold('ALL COMMANDS')}  ${style.dim('"help <command>" shows every option and more examples')}`,
    ...commandNames().map((name) => `  ${style.yellow(name.padEnd(11))}${findCommand(name)?.summary ?? ''}`),
    '',
    `${style.bold('ALSO')}  ${SESSION_COMMANDS.map(([name]) => style.yellow(name.split(' ')[0])).join(' · ')}   ${style.dim('Up/Down = past commands · Tab = complete · quote values with spaces')}`,
    '',
  ];
  return lines.join('\n');
}

export function renderUsage(style: Style): string {
  return [
    style.bold('Usage'),
    '  npm run cli                       interactive console',
    '  npm run cli -- <command> [args]   run one command and exit',
    '',
    style.bold('Options'),
    '  --url <url>   sync hub address (default: $TRACKFLOW_SYNC_URL or http://127.0.0.1:3000)',
    '  --offline     run locally without syncing with the page',
    '  --help        show this help',
    '',
    renderInstructions(style),
  ].join('\n');
}

// Returns null when there is no such command.
export function renderCommandHelp(name: string, style: Style): string | null {
  const spec = findCommand(name);
  if (!spec) return null;
  return [
    `${style.bold(spec.name)} - ${spec.summary}`,
    '',
    style.bold('Usage'),
    ...spec.usage.map((line) => `  ${line}`),
    '',
    style.bold('Examples'),
    ...spec.examples.map((line) => `  ${style.yellow(line)}`),
    '',
  ].join('\n');
}
