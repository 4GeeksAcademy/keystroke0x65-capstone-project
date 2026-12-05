import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Carrier, Product, Shipment } from '../src/types/models.ts';
import type { CommandFailure, CommandResult, CommandSuccess, Dataset } from '../src/commands/types.ts';
import { commandNames, findCommand } from '../src/commands/registry.ts';
import { runCommand } from '../src/commands/run.ts';
import { sampleDataset } from '../src/data/sample-data.ts';

const data: Dataset = sampleDataset;

function ok(input: string, dataset: Dataset = data): CommandSuccess {
  const result = runCommand(input, dataset);
  assert.equal(result.ok, true, result.ok ? '' : result.error);
  return result as CommandSuccess;
}
function fail(input: string, dataset: Dataset = data): CommandFailure {
  const result: CommandResult = runCommand(input, dataset);
  assert.equal(result.ok, false, `expected "${input}" to fail`);
  return result as CommandFailure;
}

describe('registry', () => {
  it('exposes the data commands', () => {
    assert.deepEqual(commandNames(), ['inventory', 'carriers', 'search', 'compare', 'report', 'validate']);
  });
  it('gives every command a summary, usage and at least one example that runs', () => {
    for (const name of commandNames()) {
      const spec = findCommand(name);
      assert.ok(spec);
      assert.ok(spec.summary.length > 0, name);
      assert.ok(spec.usage.length > 0, name);
      assert.ok(spec.examples.length > 0, name);
      for (const example of spec.examples) ok(example);
    }
  });
});

describe('runCommand basics', () => {
  it('echoes the normalized input and command name', () => {
    const result = ok('  report   categories ');
    assert.equal(result.input, 'report categories');
    assert.equal(result.command, 'report');
  });
  it('rejects blank input as a usage error', () => {
    assert.equal(fail('   ').errorType, 'usage');
  });
  it('rejects unknown commands and suggests help', () => {
    const result = fail('frobnicate');
    assert.equal(result.errorType, 'usage');
    assert.match(result.error, /Unknown command "frobnicate"/);
    assert.match(result.error, /help/);
  });
  it('matches command names case-insensitively', () => {
    assert.equal(ok('REPORT value').command, 'report');
  });
  it('rejects input that is too long', () => {
    assert.equal(fail(`search sku ${'x'.repeat(20_000)}`).errorType, 'usage');
  });
  it('turns an unclosed quote into a usage error', () => {
    assert.equal(fail('inventory --warehouse "Los').errorType, 'usage');
  });
});

describe('inventory', () => {
  it('lists every product by default', () => {
    const result = ok('inventory');
    assert.equal(result.panel, 'inventory');
    assert.equal((result.data as Product[]).length, 16);
  });
  it('combines warehouse, category, low-stock and sort', () => {
    const products = ok('inventory --warehouse "Los Angeles" --category Electronics --low-stock --sort asc').data as Product[];
    assert.deepEqual(products.map((p) => p.sku), ['MON-LG-27']);
  });
  it('sorts by stock descending', () => {
    const products = ok('inventory --sort desc').data as Product[];
    assert.equal(products[0].sku, 'GIFT-CARD-50');
    assert.ok(products.every((p, i) => i === 0 || products[i - 1].stockQuantity >= p.stockQuantity));
  });
  it('accepts warehouse and category values in any case', () => {
    assert.equal((ok('inventory --warehouse zaragoza --category home').data as Product[]).length, 2);
  });
  it('rejects unknown warehouse, category and sort values', () => {
    assert.match(fail('inventory --warehouse Paris').error, /Los Angeles, Zaragoza/);
    assert.match(fail('inventory --category Toys').error, /Fashion/);
    assert.match(fail('inventory --sort sideways').error, /asc, desc/);
  });
  it('rejects unexpected positional arguments', () => {
    assert.equal(fail('inventory extra').errorType, 'usage');
  });
  it('returns [] for an empty dataset', () => {
    assert.deepEqual(ok('inventory', { products: [], carriers: [], shipments: [] }).data, []);
  });
});

describe('carriers', () => {
  it('lists carriers in dataset order by default', () => {
    const carriers = ok('carriers').data as Carrier[];
    assert.equal(carriers.length, 7);
    assert.equal(carriers[0].id, 'CAR-UPS');
  });
  it('sorts by reliability', () => {
    const carriers = ok('carriers --sort desc').data as Carrier[];
    assert.equal(carriers[0].id, 'CAR-DHL');
    assert.ok(carriers.every((c, i) => i === 0 || carriers[i - 1].onTimeRate >= c.onTimeRate));
  });
});

describe('search', () => {
  it('finds a product by SKU, ignoring case', () => {
    const result = ok('search sku shoe-blk-42');
    assert.equal(result.panel, 'search');
    assert.equal((result.data as Product).sku, 'SHOE-BLK-42');
  });
  it('returns null data for an unknown SKU (not an error)', () => {
    assert.equal(ok('search sku NOPE').data, null);
  });
  it('finds a shipment by ID', () => {
    assert.equal((ok('search shipment SH-2024-8831').data as Shipment).status, 'Failed');
  });
  it('binary-searches a product by weight', () => {
    const data = ok('search weight 2.3').data as { index: number; product: Product | null; sortedWeightsKg: number[] };
    assert.equal(data.product?.sku, 'LAPTOP-DELL-15');
    assert.equal(data.sortedWeightsKg[data.index], 2.3);
  });
  it('returns index -1 for an unknown weight', () => {
    const data = ok('search weight 42').data as { index: number; product: Product | null };
    assert.equal(data.index, -1);
    assert.equal(data.product, null);
  });
  it('rejects a non-numeric weight, unknown kind and missing value', () => {
    assert.match(fail('search weight heavy').error, /number/);
    assert.equal(fail('search colour red').errorType, 'usage');
    assert.equal(fail('search sku').errorType, 'usage');
    assert.equal(fail('search').errorType, 'usage');
  });
});

describe('compare', () => {
  it('scores and prices every carrier and picks the best (briefing rule)', () => {
    const result = ok('compare SH-2024-8821');
    assert.equal(result.panel, 'carriers');
    const data = result.data as { shipmentId: string; productSku: string; comparisons: Array<{ carrierId: string; score: number; cost: number; suitable: boolean }>; best: { carrierId: string; score: number; cost: number } | null };
    assert.equal(data.shipmentId, 'SH-2024-8821');
    assert.equal(data.productSku, 'LAPTOP-DELL-15');
    assert.equal(data.comparisons.length, 7);
    const byId = Object.fromEntries(data.comparisons.map((c) => [c.carrierId, c]));
    assert.deepEqual([byId['CAR-UPS'].score, byId['CAR-UPS'].cost], [76.4, 30.89]);
    assert.deepEqual([byId['CAR-DHL'].score, byId['CAR-DHL'].cost], [98.5, 63.18]);
    assert.deepEqual([byId['CAR-FEDEX'].score, byId['CAR-FEDEX'].cost], [77, 36.05]);
    assert.deepEqual([byId['CAR-MRW'].score, byId['CAR-MRW'].cost], [80.8, 38.86]);
    assert.deepEqual([byId['CAR-LACOURIER'].score, byId['CAR-LACOURIER'].cost], [59.6, 56.51]);
    assert.deepEqual([byId['CAR-ZGZRAPIDO'].score, byId['CAR-ZGZRAPIDO'].cost], [78.7, 68.04]);
    assert.ok(data.comparisons.every((c) => c.suitable === c.score >= 50));
    assert.deepEqual(data.best, { carrierId: 'CAR-UPS', carrier: 'UPS', score: 76.4, cost: 30.89 });
  });
  it('can price the shipment for a different product', () => {
    const data = ok('compare SH-2024-8821 --product perfume-coco-50').data as { productSku: string };
    assert.equal(data.productSku, 'PERFUME-COCO-50');
  });
  it('accepts the shipment ID in any case', () => {
    assert.equal((ok('compare sh-2024-8821').data as { shipmentId: string }).shipmentId, 'SH-2024-8821');
  });
  it('fails with a runtime error for an unknown shipment or product', () => {
    const unknownShipment = fail('compare SH-0000');
    assert.equal(unknownShipment.errorType, 'runtime');
    assert.match(unknownShipment.error, /No shipment with ID "SH-0000"/);
    assert.match(fail('compare SH-2024-8821 --product NOPE').error, /No product with SKU "NOPE"/);
  });
  it('fails with a runtime error instead of crashing when a carrier is invalid', () => {
    const broken: Dataset = { ...data, carriers: [{ ...data.carriers[0], maxWeightKg: 0 }] };
    const result = fail('compare SH-2024-8821', broken);
    assert.equal(result.errorType, 'runtime');
    assert.match(result.error, /Carrier invalid/);
  });
  it('requires a shipment ID', () => {
    assert.equal(fail('compare').errorType, 'usage');
  });
});

describe('report', () => {
  it('counts products by category', () => {
    const result = ok('report categories');
    assert.equal(result.panel, 'reports');
    assert.deepEqual(result.data, { Fashion: 4, Electronics: 4, Cosmetics: 3, Home: 3, Other: 2 });
  });
  it('totals inventory value', () => {
    assert.deepEqual(ok('report value').data, { totalValueUSD: 52950 });
  });
  it('averages shipment distance', () => {
    const distance = ok('report distance').data as { shortest: Shipment; averageDistanceKm: number; longest: Shipment };
    assert.equal(distance.averageDistanceKm, 685.19);
    assert.equal(distance.shortest.id, 'SH-2024-8830');
    assert.equal(distance.shortest.destination.distanceKm, 8);
    assert.equal(distance.longest.id, 'SH-2024-8836');
    assert.equal(distance.longest.destination.distanceKm, 4500);
  });
  it('groups shipments by status', () => {
    const groups = ok('report status').data as Record<string, Shipment[]>;
    assert.equal(groups.Delivered.length, 5);
  });
  it('lists the top 3 carriers by default and honours --n', () => {
    assert.equal((ok('report top').data as unknown[]).length, 3);
    assert.deepEqual(ok('report top --n 1').data, [{ carrier: 'SEUR', count: 3 }]);
  });
  it('rejects a bad --n and unknown report names', () => {
    assert.match(fail('report top --n 0').error, /positive whole number/);
    assert.match(fail('report top --n 2.5').error, /positive whole number/);
    assert.match(fail('report weather').error, /categories, value, distance, status, top/);
    assert.equal(fail('report').errorType, 'usage');
  });
});

describe('validate', () => {
  it('validates a stored product, shipment or carrier', () => {
    assert.deepEqual(ok('validate product SHOE-BLK-42').data, { recordType: 'product', recordId: 'SHOE-BLK-42', valid: true, errors: [] });
    assert.equal((ok('validate shipment SH-2024-8821').data as { valid: boolean }).valid, true);
    assert.equal((ok('validate carrier CAR-SEUR').data as { valid: boolean }).valid, true);
    assert.equal(ok('validate product SHOE-BLK-42').panel, 'validation');
  });
  it('validates a pasted JSON record and lists its errors', () => {
    const data = ok(`validate product --json '{"sku":"","weightKg":0,"dimensions":{"lengthCm":1,"widthCm":1,"heightCm":1},"stockQuantity":1,"minStockThreshold":0,"unitCostUSD":1}'`).data as { valid: boolean; errors: string[]; recordId: string };
    assert.equal(data.valid, false);
    assert.equal(data.recordId, '(pasted JSON)');
    assert.deepEqual(data.errors, ['sku must not be empty', 'weightKg must be > 0 and <= 100']);
  });
  it('rejects JSON that is not an object', () => {
    assert.match(fail(`validate carrier --json '[1,2]'`).error, /JSON object/);
    assert.match(fail(`validate carrier --json 'not json'`).error, /Invalid JSON/);
  });
  it('fails for an unknown record and an unknown type', () => {
    assert.equal(fail('validate product NOPE').errorType, 'runtime');
    assert.equal(fail('validate order X').errorType, 'usage');
  });
  it('needs either an ID or --json, not both', () => {
    assert.equal(fail('validate product').errorType, 'usage');
    assert.equal(fail(`validate product SHOE-BLK-42 --json '{}'`).errorType, 'usage');
  });
});

describe('inventory --sort-by (several fields)', () => {
  it('sorts by warehouse, then by stock high to low', () => {
    const products = ok('inventory --sort-by warehouse:asc,stockQuantity:desc').data as Product[];
    assert.deepEqual(products.map((p) => p.warehouse), [...products.map((p) => p.warehouse)].sort());
    const la = products.filter((p) => p.warehouse === 'Los Angeles').map((p) => p.stockQuantity);
    assert.deepEqual(la, [...la].sort((a, b) => b - a));
  });
  it('defaults each field to ascending and ignores field-name case', () => {
    const products = ok('inventory --category Home --sort-by UNITCOSTUSD').data as Product[];
    const costs = products.map((p) => p.unitCostUSD);
    assert.deepEqual(costs, [...costs].sort((a, b) => a - b));
  });
  it('rejects an unknown field or order as a usage error', () => {
    assert.equal(fail('inventory --sort-by colour').errorType, 'usage');
    assert.match(fail('inventory --sort-by sku:sideways').error, /order/i);
  });
  it('cannot be combined with --sort', () => {
    assert.equal(fail('inventory --sort asc --sort-by sku').errorType, 'usage');
  });
});

describe('validate shipment dates', () => {
  it('reads an ISO date string in pasted JSON as a date', () => {
    const json = '{"quantity":1,"declaredValueUSD":10,"destination":{"distanceKm":5},"createdAt":"2024-03-15"}';
    assert.deepEqual((ok(`validate shipment --json '${json}'`).data as { errors: string[] }).errors, []);
  });
  it('reports a future or unreadable date in pasted JSON', () => {
    const future = '{"quantity":1,"declaredValueUSD":10,"destination":{"distanceKm":5},"createdAt":"2999-01-01"}';
    assert.deepEqual((ok(`validate shipment --json '${future}'`).data as { errors: string[] }).errors, ['createdAt must not be in the future']);
    const garbled = '{"quantity":1,"declaredValueUSD":10,"destination":{"distanceKm":5},"createdAt":"soon"}';
    assert.deepEqual((ok(`validate shipment --json '${garbled}'`).data as { errors: string[] }).errors, ['createdAt must be a valid date']);
  });
});

describe('report distance with no shipments', () => {
  it('returns no shortest or longest shipment and a 0 km average', () => {
    assert.deepEqual(ok('report distance', { ...data, shipments: [] }).data, { shortest: null, averageDistanceKm: 0, longest: null });
  });
});

describe('inventory price range', () => {
  it('filters by --min-price and --max-price, both included', () => {
    const products = ok('inventory --min-price 55 --max-price 120').data as Product[];
    assert.ok(products.length > 0);
    assert.ok(products.every((p) => p.unitCostUSD >= 55 && p.unitCostUSD <= 120));
    assert.ok(products.some((p) => p.unitCostUSD === 55) && products.some((p) => p.unitCostUSD === 120));
  });
  it('treats a missing bound as open-ended', () => {
    const cheap = ok('inventory --max-price 20').data as Product[];
    assert.ok(cheap.length > 0 && cheap.every((p) => p.unitCostUSD <= 20));
    const pricey = ok('inventory --min-price 500').data as Product[];
    assert.ok(pricey.length > 0 && pricey.every((p) => p.unitCostUSD >= 500));
  });
  it('combines with the other filters and shows the range in the title', () => {
    const result = ok('inventory --warehouse "Los Angeles" --min-price 100');
    assert.ok((result.data as Product[]).every((p) => p.warehouse === 'Los Angeles' && p.unitCostUSD >= 100));
    assert.match(result.title, /\$100/);
  });
  it('rejects a price that is not a number, or is negative, as a usage error', () => {
    assert.equal(fail('inventory --min-price cheap').errorType, 'usage');
    assert.equal(fail('inventory --max-price -5').errorType, 'usage');
  });
  it('rejects a minimum above the maximum as a usage error', () => {
    assert.match(fail('inventory --min-price 100 --max-price 50').error, /min-price/);
  });
});
