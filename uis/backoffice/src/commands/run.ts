import type { CommandResult, Dataset } from './types.ts';
import { CommandUsageError, joinTokens, parseArgs, tokenize } from './tokenize.ts';
import { findCommand } from './registry.ts';

export const MAX_INPUT_LENGTH = 10_000;

// Runs one line of command text against a dataset. Never throws: every problem
// becomes a CommandFailure so the CLI and the page can show it the same way.
export function runCommand(rawInput: string, data: Dataset): CommandResult {
  const fallbackInput = rawInput.trim();

  if (fallbackInput.length > MAX_INPUT_LENGTH) {
    return usageFailure('', fallbackInput.slice(0, 80) + '…', `Command is too long (max ${MAX_INPUT_LENGTH} characters)`);
  }

  let tokens: string[];
  try {
    tokens = tokenize(fallbackInput);
  } catch (error) {
    return usageFailure('', fallbackInput, (error as Error).message);
  }

  if (tokens.length === 0) return usageFailure('', '', 'Type a command, or "help" to see them all');

  const input = joinTokens(tokens);
  const name = tokens[0].toLowerCase();
  const spec = findCommand(name);
  if (!spec) return usageFailure(name, input, `Unknown command "${tokens[0]}". Type "help" to see the commands`);

  try {
    const output = spec.run(parseArgs(tokens.slice(1), spec.flags), data);
    return { ok: true, command: spec.name, input, panel: spec.panel, title: output.title, data: output.data };
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    // Errors thrown by the utils (e.g. "Carrier invalid: ...") count as runtime failures.
    const isUsage = error instanceof CommandUsageError;
    return {
      ok: false,
      command: spec.name,
      input,
      panel: spec.panel,
      title: isUsage ? `${spec.name}: invalid command` : `${spec.name}: failed`,
      error: error.message,
      errorType: isUsage ? 'usage' : 'runtime',
    };
  }
}

function usageFailure(command: string, input: string, error: string): CommandResult {
  return { ok: false, command, input, panel: null, title: 'Invalid command', error, errorType: 'usage' };
}
