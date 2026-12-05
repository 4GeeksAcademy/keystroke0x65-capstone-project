import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CommandUsageError, joinTokens, parseArgs, tokenize } from '../src/commands/tokenize.ts';

describe('tokenize', () => {
  it('splits on whitespace', () => {
    assert.deepEqual(tokenize('report  top   --n 3'), ['report', 'top', '--n', '3']);
  });
  it('keeps double- and single-quoted values together', () => {
    assert.deepEqual(tokenize('inventory --warehouse "Los Angeles"'), ['inventory', '--warehouse', 'Los Angeles']);
    assert.deepEqual(tokenize(`validate product --json '{"sku": "A B"}'`), ['validate', 'product', '--json', '{"sku": "A B"}']);
  });
  it('supports backslash escapes inside quotes', () => {
    assert.deepEqual(tokenize(`x "say \\"hi\\""`), ['x', 'say "hi"']);
  });
  it('keeps an empty quoted string as a token', () => {
    assert.deepEqual(tokenize('search sku ""'), ['search', 'sku', '']);
  });
  it('returns [] for blank input', () => {
    assert.deepEqual(tokenize('   '), []);
  });
  it('throws a usage error for an unclosed quote', () => {
    assert.throws(() => tokenize('inventory --warehouse "Los Angeles'), CommandUsageError);
  });
});

describe('joinTokens', () => {
  it('round-trips through tokenize', () => {
    const cases = [
      ['inventory', '--warehouse', 'Los Angeles'],
      ['validate', 'product', '--json', `{"name": "Men's \\"Pro\\" Shoe"}`],
      ['search', 'sku', ''],
    ];
    for (const tokens of cases) assert.deepEqual(tokenize(joinTokens(tokens)), tokens);
  });
  it('leaves simple tokens unquoted', () => {
    assert.equal(joinTokens(['report', 'top', '--n', '3']), 'report top --n 3');
  });
});

describe('parseArgs', () => {
  const spec = { warehouse: 'string', 'low-stock': 'boolean' } as const;
  it('separates positionals from flags', () => {
    assert.deepEqual(parseArgs(['a', '--warehouse', 'Zaragoza', 'b', '--low-stock'], spec), {
      positionals: ['a', 'b'],
      flags: { warehouse: 'Zaragoza', 'low-stock': true },
    });
  });
  it('accepts --flag=value', () => {
    assert.deepEqual(parseArgs(['--warehouse=Los Angeles'], spec).flags, { warehouse: 'Los Angeles' });
  });
  it('throws for an unknown flag', () => {
    assert.throws(() => parseArgs(['--colour', 'red'], spec), /Unknown option --colour/);
  });
  it('throws when a string flag has no value', () => {
    assert.throws(() => parseArgs(['--warehouse'], spec), /--warehouse needs a value/);
  });
  it('throws when a boolean flag is given a value', () => {
    assert.throws(() => parseArgs(['--low-stock=yes'], spec), /--low-stock does not take a value/);
  });
});
