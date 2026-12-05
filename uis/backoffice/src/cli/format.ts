// Turns command results into terminal text: tables for lists, aligned pairs for reports.
import type { Carrier, Product, Shipment } from '../types/models.ts';
import type { CommandFailure, CommandResult, CommandSuccess } from '../commands/types.ts';
import { tokenize } from '../commands/tokenize.ts';
import type { Style } from './style.ts';

type Cell = string | number;

const money = (value: number): string => `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function table(headers: string[], rows: Cell[][], style: Style): string {
  const widths = headers.map((header, col) => Math.max(header.length, ...rows.map((row) => String(row[col]).length)));
  const isNumeric = (cell: Cell): boolean => typeof cell === 'number' || /^\$?-?[\d,]+(\.\d+)?$/.test(cell);
  const line = (cells: Cell[]): string => cells
    .map((cell, col) => (isNumeric(cell) ? String(cell).padStart(widths[col]) : String(cell).padEnd(widths[col])))
    .join('  ')
    .trimEnd();
  return [style.bold(line(headers)), style.dim(widths.map((w) => '-'.repeat(w)).join('  ')), ...rows.map(line)].join('\n');
}

function pairs(entries: Array<[string, Cell]>): string {
  const width = Math.max(...entries.map(([key]) => key.length));
  return entries.map(([key, value]) => `  ${key.padEnd(width)}  ${value}`).join('\n');
}

function productTable(products: Product[], style: Style): string {
  if (products.length === 0) return style.dim('No products match.');
  return table(
    ['SKU', 'Name', 'Category', 'Warehouse', 'Stock', 'Min', 'Kg', 'Unit $', 'Status'],
    products.map((p) => [p.sku, p.name, p.category, p.warehouse, p.stockQuantity, p.minStockThreshold, p.weightKg, p.unitCostUSD.toFixed(2), p.status]),
    style,
  );
}

function carrierTable(carriers: Carrier[], style: Style): string {
  if (carriers.length === 0) return style.dim('No carriers.');
  return table(
    ['ID', 'Name', 'Countries', 'On-time %', 'Days', 'Max kg', 'Fragile', 'Priorities'],
    carriers.map((c) => [c.id, c.name, c.operatesIn.join(', '), c.onTimeRate, c.avgDeliveryDays, c.maxWeightKg, c.handlesFragile ? 'yes' : 'no', c.acceptsPriority.join(', ')]),
    style,
  );
}

function productDetails(product: Product): string {
  return pairs([
    ['SKU', product.sku], ['Name', product.name], ['Category', product.category], ['Warehouse', product.warehouse],
    ['Stock', `${product.stockQuantity} (alert at ${product.minStockThreshold})`], ['Weight', `${product.weightKg} kg`],
    ['Size', `${product.dimensions.lengthCm} x ${product.dimensions.widthCm} x ${product.dimensions.heightCm} cm`],
    ['Unit cost', money(product.unitCostUSD)], ['Fragile', product.isFragile ? 'yes' : 'no'], ['Status', product.status],
  ]);
}

function shipmentDetails(shipment: Shipment): string {
  const { destination } = shipment;
  return pairs([
    ['ID', shipment.id], ['SKU', `${shipment.sku} x ${shipment.quantity}`], ['Route', `${shipment.origin} -> ${destination.city}, ${destination.country} ${destination.postalCode}`],
    ['Distance', `${destination.distanceKm} km`], ['Priority', shipment.priority], ['Declared', money(shipment.declaredValueUSD)],
    ['Carrier', shipment.carrier ?? '(not assigned)'], ['Status', shipment.status], ['Created', String(shipment.createdAt).slice(0, 10)],
  ]);
}

function formatSearch(result: CommandSuccess, style: Style): string {
  const kind = tokenize(result.input)[1]?.toLowerCase();
  if (kind === 'weight') {
    const data = result.data as { weightKg: number; index: number; product: Product | null; sortedWeightsKg: number[] };
    const found = data.product
      ? `Found at index ${data.index} of the weight-sorted list:\n${productDetails(data.product)}`
      : style.dim(`No product weighs ${data.weightKg} kg (binary search returned -1).`);
    return `${found}\n${style.dim(`Sorted weights (kg): ${data.sortedWeightsKg.join(', ')}`)}`;
  }
  if (result.data === null) return style.dim(kind === 'shipment' ? 'No shipment found.' : 'No product found.');
  return kind === 'shipment' ? shipmentDetails(result.data as Shipment) : productDetails(result.data as Product);
}

function formatCompare(result: CommandSuccess, style: Style): string {
  const data = result.data as { comparisons: Array<{ carrier: string; score: number; cost: number; suitable: boolean }>; best: { carrier: string; score: number; cost: number } | null };
  const rows = data.comparisons.map((c) => [c.carrier, c.score, c.cost.toFixed(2), c.suitable ? 'yes' : 'no (< 50)']);
  const verdict = data.best
    ? style.green(`Best carrier: ${data.best.carrier} (score ${data.best.score}, ${money(data.best.cost)})`)
    : style.red('No suitable carrier: every carrier scored under 50.');
  return `${table(['Carrier', 'Score', 'Cost $', 'Suitable'], rows, style)}\n\n${verdict}`;
}

function formatReport(result: CommandSuccess, style: Style): string {
  const name = tokenize(result.input)[1]?.toLowerCase();
  const data = result.data as Record<string, unknown>;
  switch (name) {
    case 'value':
      return pairs([['Total inventory value', money(data.totalValueUSD as number)]]);
    case 'distance': {
      const { shortest, averageDistanceKm, longest } = data as { shortest: Shipment | null; averageDistanceKm: number; longest: Shipment | null };
      const describe = (shipment: Shipment | null): string => (shipment
        ? `${shipment.destination.distanceKm} km  ${shipment.id}  ${style.dim(`${shipment.origin} -> ${shipment.destination.city}`)}`
        : style.dim('no shipments'));
      return pairs([['Shortest', describe(shortest)], ['Average', `${averageDistanceKm} km`], ['Longest', describe(longest)]]);
    }
    case 'status':
      return pairs(Object.entries(data as Record<string, Shipment[]>).map(([status, group]) => [status, `${group.length}  ${style.dim(group.map((s) => s.id).join(' '))}`]));
    case 'top': {
      const ranked = result.data as Array<{ carrier: string; count: number }>;
      if (ranked.length === 0) return style.dim('No shipments have a carrier yet.');
      return ranked.map((entry, i) => `  ${i + 1}. ${entry.carrier.padEnd(18)} ${entry.count} shipment${entry.count === 1 ? '' : 's'}`).join('\n');
    }
    default:
      return pairs(Object.entries(data as Record<string, number>));
  }
}

function formatValidation(result: CommandSuccess, style: Style): string {
  const data = result.data as { valid: boolean; errors: string[] };
  if (data.valid) return style.green('  Valid: passes every business rule.');
  return [style.red(`  Invalid (${data.errors.length}):`), ...data.errors.map((error) => `   - ${error}`)].join('\n');
}

function formatBody(result: CommandSuccess, style: Style): string {
  switch (result.command) {
    case 'inventory': return productTable(result.data as Product[], style);
    case 'carriers': return carrierTable(result.data as Carrier[], style);
    case 'search': return formatSearch(result, style);
    case 'compare': return formatCompare(result, style);
    case 'report': return formatReport(result, style);
    case 'validate': return formatValidation(result, style);
    default: return JSON.stringify(result.data, null, 2);
  }
}

export function formatFailure(result: CommandFailure, style: Style): string {
  const hint = result.errorType === 'usage' && result.command ? style.dim(`\n  Type "help ${result.command}" for usage and examples.`) : '';
  return `${style.red('Error:')} ${result.error}${hint}`;
}

export function formatResult(result: CommandResult, style: Style): string {
  if (!result.ok) return formatFailure(result, style);
  return `${style.bold(result.title)}\n${formatBody(result, style)}`;
}
