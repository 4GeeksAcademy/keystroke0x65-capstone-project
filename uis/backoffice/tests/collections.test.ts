import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { filterLowStockProducts, filterProductsByCategory, filterProductsByPriceRange, filterProductsByWarehouse, sortCarriersByReliability, sortProductsByFields, sortProductsByStock } from '../src/utils/collections.ts';
import { briefingCarriers, briefingProducts, dhl, laptop, makeProduct, perfume, seur, shoe, ups } from './fixtures.ts';

describe('filterProductsByWarehouse', () => {
  it('returns only Los Angeles products', () => {
    assert.deepEqual(filterProductsByWarehouse(briefingProducts, 'Los Angeles'), [shoe, perfume]);
  });
  it('returns only Zaragoza products', () => {
    assert.deepEqual(filterProductsByWarehouse(briefingProducts, 'Zaragoza'), [laptop]);
  });
  it('returns [] for an empty array', () => {
    assert.deepEqual(filterProductsByWarehouse([], 'Zaragoza'), []);
  });
});

describe('filterProductsByCategory', () => {
  it('returns the products in a category', () => {
    assert.deepEqual(filterProductsByCategory(briefingProducts, 'Cosmetics'), [perfume]);
    assert.deepEqual(filterProductsByCategory(briefingProducts, 'Fashion'), [shoe]);
    assert.deepEqual(filterProductsByCategory(briefingProducts, 'Electronics'), [laptop]);
  });
  it('returns [] when no product is in the category', () => {
    assert.deepEqual(filterProductsByCategory(briefingProducts, 'Home'), []);
    assert.deepEqual(filterProductsByCategory(briefingProducts, 'Other'), []);
  });
  it('returns [] for an empty array', () => {
    assert.deepEqual(filterProductsByCategory([], 'Fashion'), []);
  });
});

describe('filterLowStockProducts', () => {
  it('returns products at or below their threshold', () => {
    assert.deepEqual(filterLowStockProducts(briefingProducts), [laptop]);
  });
  it('treats stock equal to the threshold as low', () => {
    const atThreshold = { ...shoe, stockQuantity: 20 };
    assert.deepEqual(filterLowStockProducts([atThreshold]), [atThreshold]);
  });
  it('returns [] for an empty array', () => {
    assert.deepEqual(filterLowStockProducts([]), []);
  });
});

describe('sortProductsByStock', () => {
  it('sorts ascending', () => {
    assert.deepEqual(sortProductsByStock(briefingProducts, 'asc'), [laptop, shoe, perfume]);
  });
  it('sorts descending', () => {
    assert.deepEqual(sortProductsByStock(briefingProducts, 'desc'), [perfume, shoe, laptop]);
  });
  it('does not mutate the input array', () => {
    const input = [...briefingProducts];
    sortProductsByStock(input, 'desc');
    assert.deepEqual(input, briefingProducts);
  });
  it('returns a new array', () => {
    assert.notEqual(sortProductsByStock(briefingProducts, 'asc'), briefingProducts);
  });
  it('returns [] for an empty array', () => {
    assert.deepEqual(sortProductsByStock([], 'asc'), []);
  });
});

describe('sortCarriersByReliability', () => {
  it('sorts by on-time rate ascending', () => {
    assert.deepEqual(sortCarriersByReliability(briefingCarriers, 'asc'), [ups, seur, dhl]);
  });
  it('sorts by on-time rate descending', () => {
    assert.deepEqual(sortCarriersByReliability(briefingCarriers, 'desc'), [dhl, seur, ups]);
  });
  it('does not mutate the input array', () => {
    const input = [dhl, ups, seur];
    sortCarriersByReliability(input, 'asc');
    assert.deepEqual(input, [dhl, ups, seur]);
  });
  it('returns [] for an empty array', () => {
    assert.deepEqual(sortCarriersByReliability([], 'desc'), []);
  });
});

describe('sortProductsByFields', () => {
  const laShoe = makeProduct({ sku: 'A', warehouse: 'Los Angeles', category: 'Fashion', stockQuantity: 5, unitCostUSD: 30 });
  const laMug = makeProduct({ sku: 'B', warehouse: 'Los Angeles', category: 'Home', stockQuantity: 50, unitCostUSD: 10 });
  const zgzLamp = makeProduct({ sku: 'C', warehouse: 'Zaragoza', category: 'Home', stockQuantity: 20, unitCostUSD: 30 });
  const zgzDress = makeProduct({ sku: 'D', warehouse: 'Zaragoza', category: 'Fashion', stockQuantity: 20, unitCostUSD: 90 });
  const mixed = [zgzLamp, laShoe, zgzDress, laMug];

  it('sorts by the first field, then breaks ties with the next one', () => {
    const sorted = sortProductsByFields(mixed, [{ field: 'warehouse', order: 'asc' }, { field: 'stockQuantity', order: 'desc' }]);
    assert.deepEqual(sorted.map((p) => p.sku), ['B', 'A', 'C', 'D']);
  });
  it('uses a third field when the first two tie', () => {
    const sorted = sortProductsByFields(mixed, [{ field: 'warehouse', order: 'desc' }, { field: 'stockQuantity', order: 'asc' }, { field: 'unitCostUSD', order: 'desc' }]);
    assert.deepEqual(sorted.map((p) => p.sku), ['D', 'C', 'A', 'B']);
  });
  it('sorts text fields alphabetically and numbers numerically', () => {
    assert.deepEqual(sortProductsByFields(mixed, [{ field: 'category', order: 'asc' }, { field: 'sku', order: 'asc' }]).map((p) => p.sku), ['A', 'D', 'B', 'C']);
    assert.deepEqual(sortProductsByFields(mixed, [{ field: 'unitCostUSD', order: 'asc' }, { field: 'sku', order: 'desc' }]).map((p) => p.sku), ['B', 'C', 'A', 'D']);
  });
  it('keeps the original order of products that tie on every field', () => {
    const twin = makeProduct({ sku: 'E', warehouse: 'Zaragoza', stockQuantity: 20 });
    const sorted = sortProductsByFields([zgzLamp, twin, zgzDress], [{ field: 'warehouse', order: 'asc' }, { field: 'stockQuantity', order: 'asc' }]);
    assert.deepEqual(sorted.map((p) => p.sku), ['C', 'E', 'D']);
  });
  it('returns an unchanged copy when no criteria are given', () => {
    const sorted = sortProductsByFields(mixed, []);
    assert.deepEqual(sorted, mixed);
    assert.notEqual(sorted, mixed);
  });
  it('does not change the input array', () => {
    const before = [...mixed];
    sortProductsByFields(mixed, [{ field: 'stockQuantity', order: 'asc' }]);
    assert.deepEqual(mixed, before);
  });
  it('returns an empty array for empty input', () => {
    assert.deepEqual(sortProductsByFields([], [{ field: 'sku', order: 'asc' }]), []);
  });
});

describe('filterProductsByPriceRange', () => {
  // Briefing unit costs: shoe 35, laptop 650, perfume 85
  it('returns products whose unit cost is inside the range', () => {
    assert.deepEqual(filterProductsByPriceRange(briefingProducts, 50, 700), [laptop, perfume]);
  });
  it('includes products priced exactly at either bound', () => {
    assert.deepEqual(filterProductsByPriceRange(briefingProducts, 35, 85), [shoe, perfume]);
  });
  it('matches a single exact price when both bounds are equal', () => {
    assert.deepEqual(filterProductsByPriceRange(briefingProducts, 650, 650), [laptop]);
  });
  it('returns an empty array when nothing is in range', () => {
    assert.deepEqual(filterProductsByPriceRange(briefingProducts, 100, 600), []);
  });
  it('returns an empty array when the minimum is above the maximum', () => {
    assert.deepEqual(filterProductsByPriceRange(briefingProducts, 700, 50), []);
  });
  it('supports an open-ended range with 0 and Infinity', () => {
    assert.deepEqual(filterProductsByPriceRange(briefingProducts, 0, 85), [shoe, perfume]);
    assert.deepEqual(filterProductsByPriceRange(briefingProducts, 85, Infinity), [laptop, perfume]);
  });
  it('returns an empty array for empty input', () => {
    assert.deepEqual(filterProductsByPriceRange([], 0, 100), []);
  });
  it('does not change the input array', () => {
    const products = [...briefingProducts];
    filterProductsByPriceRange(products, 50, 700);
    assert.deepEqual(products, briefingProducts);
  });
});
