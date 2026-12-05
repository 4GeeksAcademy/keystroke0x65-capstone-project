import type { Carrier, Product, ProductCategory, Shipment, WarehouseLocation } from '../types/models.ts';
import type { CommandSpec, Dataset, ParsedArgs } from './types.ts';
import { CommandUsageError } from './tokenize.ts';
import { filterLowStockProducts, filterProductsByCategory, filterProductsByPriceRange, filterProductsByWarehouse, sortCarriersByReliability, sortProductsByFields, sortProductsByStock } from '../utils/collections.ts';
import type { ProductSortCriterion, ProductSortField } from '../utils/collections.ts';
import { binarySearchProductByWeight, findProductBySKU, findShipmentById } from '../utils/search.ts';
import { calculateAverageShipmentDistance, calculateShippingCost, calculateTotalInventoryValue, countProductsByCategory, findLongestShipment, findShortestShipment, findTopCarriers, groupShipmentsByStatus, scoreCarrierForShipment, selectBestCarrier } from '../utils/transformations.ts';
import { validateCarrier, validateProduct, validateShipment } from '../utils/validations.ts';

// Thrown when the input is valid but the operation cannot complete (e.g. unknown record).
export class CommandRuntimeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CommandRuntimeError';
  }
}

const WAREHOUSES: readonly WarehouseLocation[] = ['Los Angeles', 'Zaragoza'];
const CATEGORIES: readonly ProductCategory[] = ['Fashion', 'Electronics', 'Cosmetics', 'Home', 'Other'];
const SORT_ORDERS = ['asc', 'desc'] as const;
const SORT_FIELDS: readonly ProductSortField[] = ['sku', 'name', 'category', 'warehouse', 'stockQuantity', 'minStockThreshold', 'weightKg', 'unitCostUSD'];
const REPORTS = ['categories', 'value', 'distance', 'status', 'top'] as const;
const SEARCH_KINDS = ['sku', 'shipment', 'weight'] as const;
const RECORD_TYPES = ['product', 'shipment', 'carrier'] as const;
const DEFAULT_TOP_N = 3;
const SUITABLE_SCORE = 50;

// Matches a user-typed value against allowed options, ignoring case.
function pickOption<T extends string>(value: string, options: readonly T[], label: string): T {
  const match = options.find((option) => option.toLowerCase() === value.toLowerCase());
  if (!match) throw new CommandUsageError(`Unknown ${label} "${value}". Use one of: ${options.join(', ')}`);
  return match;
}

function stringFlag(args: ParsedArgs, name: string): string | undefined {
  const value = args.flags[name];
  return typeof value === 'string' ? value : undefined;
}

function expectPositionals(args: ParsedArgs, count: number, usage: string): string[] {
  if (args.positionals.length !== count) throw new CommandUsageError(`Usage: ${usage}`);
  return args.positionals;
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function requireShipment(shipments: Shipment[], id: string): Shipment {
  const shipment = shipments.find((s) => s.id.toLowerCase() === id.toLowerCase());
  if (!shipment) throw new CommandRuntimeError(`No shipment with ID "${id}"`);
  return shipment;
}

function requireProduct(products: Product[], sku: string): Product {
  const product = findProductBySKU(products, sku);
  if (!product) throw new CommandRuntimeError(`No product with SKU "${sku}"`);
  return product;
}

function requireCarrier(carriers: Carrier[], id: string): Carrier {
  const carrier = carriers.find((c) => c.id.toLowerCase() === id.toLowerCase());
  if (!carrier) throw new CommandRuntimeError(`No carrier with ID "${id}"`);
  return carrier;
}

// A price typed by the user: a non-negative number of dollars.
function priceFlag(args: ParsedArgs, name: string): number | undefined {
  const text = stringFlag(args, name);
  if (text === undefined) return undefined;
  const price = Number(text);
  if (text.trim() === '' || !Number.isFinite(price) || price < 0) throw new CommandUsageError(`--${name} must be a number >= 0, got "${text}"`);
  return price;
}

const usd = (value: number): string => `$${value.toLocaleString('en-US')}`;

// "warehouse:asc,stockQuantity:desc" -> sort criteria. The order defaults to asc.
function parseSortBy(text: string): ProductSortCriterion[] {
  return text.split(',').map((part) => {
    const [fieldText, orderText = 'asc', ...extra] = part.trim().split(':');
    if (extra.length > 0 || fieldText === '') throw new CommandUsageError(`Bad --sort-by entry "${part}". Use field:asc or field:desc, comma-separated`);
    return { field: pickOption(fieldText, SORT_FIELDS, 'sort field'), order: pickOption(orderText, SORT_ORDERS, 'sort order') };
  });
}

// JSON has no date type, so a pasted shipment's createdAt arrives as text: turn it into a Date
// (an unreadable one becomes "Invalid Date", which the validator reports).
function withParsedCreatedAt(record: Record<string, unknown>): Record<string, unknown> {
  return typeof record.createdAt === 'string' ? { ...record, createdAt: new Date(record.createdAt) } : record;
}

// JSON pasted by a user is untrusted: only plain objects reach the validators,
// which then check every field themselves.
function parseRecordJson(text: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new CommandUsageError(`Invalid JSON: ${(error as Error).message}`);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new CommandUsageError('--json must be a JSON object');
  }
  return parsed as Record<string, unknown>;
}

const inventory: CommandSpec = {
  name: 'inventory',
  summary: 'List products; filter by warehouse, category, low stock or price range; sort by one or more fields',
  usage: [
    'inventory [--warehouse <Los Angeles|Zaragoza>] [--category <name>] [--low-stock] [--min-price <USD>] [--max-price <USD>] [--sort <asc|desc>]',
    'inventory ... --sort-by <field[:asc|desc],field[:asc|desc],...>   sort by several fields',
    `  fields: ${SORT_FIELDS.join(', ')}`,
  ],
  examples: ['inventory', 'inventory --warehouse "Los Angeles" --low-stock', 'inventory --category Electronics --sort desc', 'inventory --min-price 50 --max-price 200', 'inventory --sort-by warehouse,stockQuantity:desc'],
  panel: 'inventory',
  flags: { warehouse: 'string', category: 'string', 'low-stock': 'boolean', 'min-price': 'string', 'max-price': 'string', sort: 'string', 'sort-by': 'string' },
  run(args, data) {
    expectPositionals(args, 0, inventory.usage[0]);
    let products = data.products;
    const warehouse = stringFlag(args, 'warehouse');
    const category = stringFlag(args, 'category');
    const sort = stringFlag(args, 'sort');
    const sortBy = stringFlag(args, 'sort-by');
    if (sort !== undefined && sortBy !== undefined) throw new CommandUsageError('Use --sort or --sort-by, not both');
    const minPrice = priceFlag(args, 'min-price');
    const maxPrice = priceFlag(args, 'max-price');
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      throw new CommandUsageError(`--min-price (${minPrice}) must not be above --max-price (${maxPrice})`);
    }
    const filters: string[] = [];

    if (warehouse !== undefined) {
      const picked = pickOption(warehouse, WAREHOUSES, 'warehouse');
      products = filterProductsByWarehouse(products, picked);
      filters.push(picked);
    }
    if (category !== undefined) {
      const picked = pickOption(category, CATEGORIES, 'category');
      products = filterProductsByCategory(products, picked);
      filters.push(picked);
    }
    if (args.flags['low-stock']) {
      products = filterLowStockProducts(products);
      filters.push('low stock');
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      products = filterProductsByPriceRange(products, minPrice ?? 0, maxPrice ?? Infinity);
      filters.push(maxPrice === undefined ? `${usd(minPrice ?? 0)} and up` : `${usd(minPrice ?? 0)} to ${usd(maxPrice)}`);
    }
    if (sort !== undefined) {
      products = sortProductsByStock(products, pickOption(sort, SORT_ORDERS, 'sort order'));
    }
    if (sortBy !== undefined) {
      products = sortProductsByFields(products, parseSortBy(sortBy));
    }

    const scope = filters.length > 0 ? ` · ${filters.join(' · ')}` : '';
    return { title: `Inventory${scope} · ${plural(products.length, 'product')}`, data: products };
  },
};

const carriers: CommandSpec = {
  name: 'carriers',
  summary: 'List carriers; sort by on-time rate',
  usage: ['carriers [--sort <asc|desc>]'],
  examples: ['carriers', 'carriers --sort desc'],
  panel: 'carriers',
  flags: { sort: 'string' },
  run(args, data) {
    expectPositionals(args, 0, carriers.usage[0]);
    const sort = stringFlag(args, 'sort');
    const list = sort === undefined ? data.carriers : sortCarriersByReliability(data.carriers, pickOption(sort, SORT_ORDERS, 'sort order'));
    const order = sort === undefined ? '' : ` · by on-time rate ${sort.toLowerCase()}`;
    return { title: `Carriers${order} · ${plural(list.length, 'carrier')}`, data: list };
  },
};

const search: CommandSpec = {
  name: 'search',
  summary: 'Find a product by SKU, a shipment by ID, or a product by weight',
  usage: ['search sku <SKU>', 'search shipment <ID>', 'search weight <kg>'],
  examples: ['search sku SHOE-BLK-42', 'search shipment SH-2024-8821', 'search weight 0.8'],
  panel: 'search',
  flags: {},
  run(args, data) {
    const [kindText, value] = expectPositionals(args, 2, search.usage.join(' | '));
    const kind = pickOption(kindText, SEARCH_KINDS, 'search type');

    if (kind === 'sku') {
      return { title: `Product lookup · ${value}`, data: findProductBySKU(data.products, value) };
    }
    if (kind === 'shipment') {
      return { title: `Shipment lookup · ${value}`, data: findShipmentById(data.shipments, value) };
    }

    const weightKg = Number(value);
    if (value.trim() === '' || !Number.isFinite(weightKg)) throw new CommandUsageError(`Weight must be a number, got "${value}"`);
    const sorted = [...data.products].sort((a, b) => a.weightKg - b.weightKg);
    const index = binarySearchProductByWeight(sorted, weightKg);
    return {
      title: `Weight lookup · ${weightKg} kg`,
      data: { weightKg, index, product: index === -1 ? null : sorted[index], sortedWeightsKg: sorted.map((p) => p.weightKg) },
    };
  },
};

const compare: CommandSpec = {
  name: 'compare',
  summary: 'Score and price every carrier for a shipment, then pick the best',
  usage: ['compare <shipment ID> [--product <SKU>]'],
  examples: ['compare SH-2024-8821', 'compare SH-2024-8836 --product DRESS-SLK-S'],
  panel: 'carriers',
  flags: { product: 'string' },
  run(args, data) {
    const [shipmentId] = expectPositionals(args, 1, compare.usage[0]);
    const shipment = requireShipment(data.shipments, shipmentId);
    const product = requireProduct(data.products, stringFlag(args, 'product') ?? shipment.sku);

    const comparisons = data.carriers.map((carrier) => {
      const score = scoreCarrierForShipment(carrier, shipment, product);
      return {
        carrierId: carrier.id,
        carrier: carrier.name,
        score,
        cost: calculateShippingCost(shipment, product, carrier),
        suitable: score >= SUITABLE_SCORE,
      };
    });
    const best = selectBestCarrier(data.carriers, shipment, product);

    return {
      title: `Carrier comparison · ${shipment.id} · ${product.sku}`,
      data: {
        shipmentId: shipment.id,
        productSku: product.sku,
        comparisons,
        best: best && { carrierId: best.carrier.id, carrier: best.carrier.name, score: best.score, cost: best.cost },
      },
    };
  },
};

const report: CommandSpec = {
  name: 'report',
  summary: 'Reports: categories, value, distance (min/avg/max), status, top',
  usage: ['report categories', 'report value', 'report distance', 'report status', 'report top [--n <count>]'],
  examples: ['report categories', 'report value', 'report distance', 'report status', 'report top --n 3'],
  panel: 'reports',
  flags: { n: 'string' },
  run(args, data) {
    const [nameText] = expectPositionals(args, 1, report.usage.join(' | '));
    const name = pickOption(nameText, REPORTS, 'report');

    switch (name) {
      case 'categories':
        return { title: 'Products by category', data: countProductsByCategory(data.products) };
      case 'value':
        return { title: 'Total inventory value', data: { totalValueUSD: calculateTotalInventoryValue(data.products) } };
      case 'distance':
        return {
          title: 'Shipment distance: shortest, average, longest',
          data: {
            shortest: findShortestShipment(data.shipments),
            averageDistanceKm: calculateAverageShipmentDistance(data.shipments),
            longest: findLongestShipment(data.shipments),
          },
        };
      case 'status':
        return { title: 'Shipments by status', data: groupShipmentsByStatus(data.shipments) };
      case 'top': {
        const nText = stringFlag(args, 'n') ?? String(DEFAULT_TOP_N);
        const n = Number(nText);
        if (!Number.isInteger(n) || n < 1) throw new CommandUsageError(`--n must be a positive whole number, got "${nText}"`);
        return { title: `Top ${n} carriers by shipments`, data: findTopCarriers(data.shipments, n) };
      }
    }
  },
};

const validate: CommandSpec = {
  name: 'validate',
  summary: 'Check a product, shipment or carrier against the business rules',
  usage: ['validate <product|shipment|carrier> <SKU or ID>', "validate <product|shipment|carrier> --json '<record>'"],
  examples: ['validate product SHOE-BLK-42', 'validate shipment SH-2024-8821', 'validate carrier CAR-SEUR', `validate carrier --json '{"id":"CAR-X","onTimeRate":120}'`],
  panel: 'validation',
  flags: { json: 'string' },
  run(args, data) {
    const json = stringFlag(args, 'json');
    const expected = json === undefined ? 2 : 1;
    const [typeText, id] = expectPositionals(args, expected, validate.usage.join(' | '));
    const recordType = pickOption(typeText, RECORD_TYPES, 'record type');
    const pasted = json === undefined ? null : parseRecordJson(json);
    const recordId = pasted ? '(pasted JSON)' : id;

    let result: { valid: boolean; errors: string[] };
    if (recordType === 'product') {
      result = validateProduct(pasted ? (pasted as unknown as Product) : requireProduct(data.products, id));
    } else if (recordType === 'shipment') {
      result = validateShipment(pasted ? (withParsedCreatedAt(pasted) as unknown as Shipment) : requireShipment(data.shipments, id));
    } else {
      result = validateCarrier(pasted ? (pasted as unknown as Carrier) : requireCarrier(data.carriers, id));
    }

    const verdict = result.valid ? 'valid' : plural(result.errors.length, 'error');
    return { title: `Validation · ${recordType} ${recordId} · ${verdict}`, data: { recordType, recordId, ...result } };
  },
};

const COMMANDS: readonly CommandSpec[] = [inventory, carriers, search, compare, report, validate];

export function commandNames(): string[] {
  return COMMANDS.map((command) => command.name);
}

export function findCommand(name: string): CommandSpec | undefined {
  return COMMANDS.find((command) => command.name === name.toLowerCase());
}
