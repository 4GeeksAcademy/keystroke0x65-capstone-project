// ANSI styling that switches off for pipes, NO_COLOR and dumb terminals.
export interface Style {
  bold(text: string): string;
  dim(text: string): string;
  red(text: string): string;
  yellow(text: string): string;
  green(text: string): string;
}

const wrap = (open: string) => (text: string): string => `\x1b[${open}m${text}\x1b[0m`;

const COLOR: Style = {
  bold: wrap('1'),
  dim: wrap('2'),
  red: wrap('38;2;220;40;60'),
  yellow: wrap('38;2;255;255;70'),
  green: wrap('38;2;80;200;120'),
};

const PLAIN: Style = {
  bold: (text) => text,
  dim: (text) => text,
  red: (text) => text,
  yellow: (text) => text,
  green: (text) => text,
};

export function createStyle(stream: { isTTY?: boolean }, env: Record<string, string | undefined>): Style {
  const enabled = Boolean(stream.isTTY) && env.NO_COLOR === undefined && env.TERM !== 'dumb';
  return enabled ? COLOR : PLAIN;
}
