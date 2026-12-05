import type { FlagSpec, ParsedArgs } from './types.ts';

// Thrown when the command text itself is wrong (bad syntax, unknown option, missing value).
export class CommandUsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CommandUsageError';
  }
}

// Splits command text like a shell: whitespace separates tokens, quotes group them,
// and a backslash inside quotes escapes the next character.
export function tokenize(input: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let inToken = false;
  let quote: '"' | "'" | null = null;

  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quote) {
      if (char === '\\' && i + 1 < input.length) {
        current += input[++i];
      } else if (char === quote) {
        quote = null;
      } else {
        current += char;
      }
    } else if (char === '"' || char === "'") {
      quote = char;
      inToken = true;
    } else if (/\s/.test(char)) {
      if (inToken) tokens.push(current);
      current = '';
      inToken = false;
    } else {
      current += char;
      inToken = true;
    }
  }

  if (quote) throw new CommandUsageError(`Missing closing ${quote} quote`);
  if (inToken) tokens.push(current);
  return tokens;
}

export function quoteToken(token: string): string {
  if (token !== '' && /^[^\s"'\\]+$/.test(token)) return token;
  return `"${token.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

// Inverse of tokenize: builds command text that tokenizes back to the same tokens.
export function joinTokens(tokens: string[]): string {
  return tokens.map(quoteToken).join(' ');
}

export function parseArgs(tokens: string[], spec: FlagSpec): ParsedArgs {
  const positionals: string[] = [];
  const flags: Record<string, string | true> = {};

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token.startsWith('--') || token === '--') {
      positionals.push(token);
      continue;
    }

    const equalsAt = token.indexOf('=');
    const name = equalsAt === -1 ? token.slice(2) : token.slice(2, equalsAt);
    const inlineValue = equalsAt === -1 ? undefined : token.slice(equalsAt + 1);
    const kind = spec[name];

    if (!kind) throw new CommandUsageError(`Unknown option --${name}`);

    if (kind === 'boolean') {
      if (inlineValue !== undefined) throw new CommandUsageError(`--${name} does not take a value`);
      flags[name] = true;
    } else if (inlineValue !== undefined) {
      flags[name] = inlineValue;
    } else {
      const next = tokens[i + 1];
      if (next === undefined || next.startsWith('--')) throw new CommandUsageError(`--${name} needs a value`);
      flags[name] = next;
      i++;
    }
  }

  return { positionals, flags };
}
