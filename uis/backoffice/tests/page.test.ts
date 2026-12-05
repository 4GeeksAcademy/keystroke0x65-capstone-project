import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { QUICK_PICKS } from '../src/cli/help.ts';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

describe('index.html', () => {
  it('offers the same numbered quick picks as the CLI', () => {
    QUICK_PICKS.forEach((pick, i) => {
      assert.ok(html.includes(`data-pick="${pick.input}"`), `missing quick pick ${i + 1}: ${pick.input}`);
    });
  });
  it('has a result panel and a tab for every command panel', () => {
    for (const panel of ['inventory', 'search', 'carriers', 'reports', 'validation']) {
      assert.ok(html.includes(`data-tab="${panel}"`), `missing tab ${panel}`);
      assert.ok(html.includes(`data-panel="${panel}"`), `missing panel ${panel}`);
    }
  });
  it('keeps the element IDs the scripts rely on', () => {
    for (const id of ['status', 'command-form', 'command-input', 'command-error', 'activity', 'products-result', 'search-result', 'report-result', 'carrier-result', 'validation-result', 'run-products', 'run-carriers', 'run-validation', 'validation-json', 'min-price', 'max-price']) {
      assert.ok(html.includes(`id="${id}"`), `missing #${id}`);
    }
  });
});
