import type { Carrier, Product, Shipment } from '../types/models.ts';

export interface Dataset {
  products: Product[];
  carriers: Carrier[];
  shipments: Shipment[];
}

// Which page panel shows a command's result.
export type Panel = 'inventory' | 'search' | 'reports' | 'carriers' | 'validation';

export interface CommandSuccess {
  ok: true;
  command: string;
  input: string;
  panel: Panel;
  title: string;
  data: unknown;
}

export interface CommandFailure {
  ok: false;
  command: string;
  input: string;
  panel: Panel | null;
  title: string;
  error: string;
  // usage: the input itself is wrong. runtime: the input was fine but the operation failed.
  errorType: 'usage' | 'runtime';
}

export type CommandResult = CommandSuccess | CommandFailure;

export type FlagKind = 'string' | 'boolean';
export type FlagSpec = Readonly<Record<string, FlagKind>>;

export interface ParsedArgs {
  positionals: string[];
  flags: Record<string, string | true>;
}

export interface CommandOutput {
  title: string;
  data: unknown;
}

export interface CommandSpec {
  name: string;
  summary: string;
  usage: string[];
  examples: string[];
  panel: Panel;
  flags: FlagSpec;
  run(args: ParsedArgs, data: Dataset): CommandOutput;
}
