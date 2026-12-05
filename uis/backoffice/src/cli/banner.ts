import type { Style } from './style.ts';

// Each letter is drawn on five rows; rows are padded to the letter's width when joined.
const GLYPHS: Record<string, string[]> = {
  T: [' _____ ', '|_   _|', '  | |  ', '  | |  ', '  |_|  '],
  R: [' ____  ', '|  _ \\ ', '| |_) |', '|  _ < ', '|_| \\_\\'],
  A: ['    _    ', '   / \\   ', '  / _ \\  ', ' / ___ \\ ', '/_/   \\_\\'],
  C: ['  ____ ', ' / ___|', '| |    ', '| |___ ', ' \\____|'],
  K: [' _  __', '| |/ /', "| ' / ", '| . \\ ', '|_|\\_\\'],
  F: [' _____ ', '|  ___|', '| |_   ', '|  _|  ', '|_|    '],
  L: [' _     ', '| |    ', '| |    ', '| |___ ', '|_____|'],
  O: ['  ___  ', ' / _ \\ ', '| | | |', '| |_| |', ' \\___/ '],
  W: ['__        __', '\\ \\      / /', ' \\ \\ /\\ / / ', '  \\ V  V /  ', '   \\_/\\_/   '],
};

export function renderWord(word: string): string[] {
  const letters = [...word].map((letter) => GLYPHS[letter] ?? GLYPHS.O);
  return [0, 1, 2, 3, 4].map((row) =>
    letters.map((glyph) => glyph[row].padEnd(Math.max(...glyph.map((line) => line.length)))).join(' ').trimEnd(),
  );
}

export function renderBanner(style: Style): string {
  const art = renderWord('TRACKFLOW').map((line) => style.yellow(line));
  const tagline = `${style.red(style.bold('  B A C K O F F I C E'))}${style.dim('   ·   warehouse & carrier console · Los Angeles · Zaragoza')}`;
  return ['', ...art, '', tagline, ''].join('\n');
}
