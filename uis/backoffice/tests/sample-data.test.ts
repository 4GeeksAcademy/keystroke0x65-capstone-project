import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sampleCarriers, sampleProducts, sampleShipments } from '../src/data/sample-data.ts';
import { filterLowStockProducts, filterProductsByWarehouse } from '../src/utils/collections.ts';
import { binarySearchProductByWeight } from '../src/utils/search.ts';
import { calculateAverageShipmentDistance, calculateTotalInventoryValue, countProductsByCategory, findLongestShipment, findShortestShipment, findTopCarriers, groupShipmentsByStatus } from '../src/utils/transformations.ts';
import { validateCarrier, validateProduct, validateShipment } from '../src/utils/validations.ts';
import { briefingCarriers, briefingProducts } from './fixtures.ts';

const unique = (values: unknown[]): boolean => new Set(values).size === values.length;

describe('sample data integrity', () => {
  it('has 16 products, 7 carriers and 16 shipments', () => {
    assert.equal(sampleProducts.length, 16);
    assert.equal(sampleCarriers.length, 7);
    assert.equal(sampleShipments.length, 16);
  });
  it('starts with the unchanged briefing products and carriers', () => {
    assert.deepEqual(sampleProducts.slice(0, 3), briefingProducts);
    assert.deepEqual(sampleCarriers.slice(0, 3), briefingCarriers);
  });
  it('passes every business validation', () => {
    for (const product of sampleProducts) assert.deepEqual(validateProduct(product).errors, [], product.sku);
    for (const carrier of sampleCarriers) assert.deepEqual(validateCarrier(carrier).errors, [], carrier.id);
    for (const shipment of sampleShipments) assert.deepEqual(validateShipment(shipment).errors, [], shipment.id);
  });
  it('uses unique SKUs, carrier IDs and shipment IDs', () => {
    assert.ok(unique(sampleProducts.map((p) => p.sku.toLowerCase())));
    assert.ok(unique(sampleCarriers.map((c) => c.id)));
    assert.ok(unique(sampleShipments.map((s) => s.id)));
  });
  it('uses unique product weights so every weight search has one answer', () => {
    assert.ok(unique(sampleProducts.map((p) => p.weightKg)));
  });
  it('only ships products that exist', () => {
    const skus = new Set(sampleProducts.map((p) => p.sku));
    for (const shipment of sampleShipments) assert.ok(skus.has(shipment.sku), shipment.id);
  });
  it('only names carriers that exist', () => {
    const names = new Set(sampleCarriers.map((c) => c.name));
    for (const shipment of sampleShipments) {
      if (shipment.carrier !== null) assert.ok(names.has(shipment.carrier), shipment.id);
    }
  });
  it('keeps product status consistent with stock', () => {
    for (const product of sampleProducts) {
      if (product.status === 'Discontinued') continue;
      const expected = product.stockQuantity === 0 ? 'Out of stock'
        : product.stockQuantity <= product.minStockThreshold ? 'Low stock' : 'Active';
      assert.equal(product.status, expected, product.sku);
    }
  });
  it('covers every category, warehouse, priority and shipment status', () => {
    assert.ok(Object.values(countProductsByCategory(sampleProducts)).every((count) => count > 0));
    assert.equal(new Set(sampleProducts.map((p) => p.warehouse)).size, 2);
    assert.equal(new Set(sampleShipments.map((s) => s.priority)).size, 3);
    assert.ok(Object.values(groupShipmentsByStatus(sampleShipments)).every((group) => group.length > 0));
  });
});

describe('reports over the sample data', () => {
  it('counts products by category', () => {
    assert.deepEqual(countProductsByCategory(sampleProducts), { Fashion: 4, Electronics: 4, Cosmetics: 3, Home: 3, Other: 2 });
  });
  it('splits products evenly between warehouses', () => {
    assert.equal(filterProductsByWarehouse(sampleProducts, 'Los Angeles').length, 8);
    assert.equal(filterProductsByWarehouse(sampleProducts, 'Zaragoza').length, 8);
  });
  it('finds the five low-stock products', () => {
    assert.deepEqual(filterLowStockProducts(sampleProducts).map((p) => p.sku), ['LAPTOP-DELL-15', 'DRESS-SLK-S', 'SNEAK-WHT-40', 'MON-LG-27', 'LIPST-RED-01']);
  });
  it('totals the inventory value', () => {
    assert.equal(calculateTotalInventoryValue(sampleProducts), 52950);
  });
  it('averages the shipment distance', () => {
    assert.equal(calculateAverageShipmentDistance(sampleShipments), 685.19);
    assert.equal(findShortestShipment(sampleShipments)?.id, 'SH-2024-8830');
    assert.equal(findLongestShipment(sampleShipments)?.id, 'SH-2024-8836');
  });
  it('groups shipments by status', () => {
    const counts = Object.fromEntries(Object.entries(groupShipmentsByStatus(sampleShipments)).map(([status, group]) => [status, group.length]));
    assert.deepEqual(counts, { Pending: 3, Assigned: 3, 'In transit': 4, Delivered: 5, Failed: 1 });
  });
  it('ranks the top carriers', () => {
    assert.deepEqual(findTopCarriers(sampleShipments, 3), [
      { carrier: 'SEUR', count: 3 },
      { carrier: 'UPS', count: 2 },
      { carrier: 'DHL Express', count: 2 },
    ]);
  });
  it('finds every product by weight once sorted', () => {
    const sorted = [...sampleProducts].sort((a, b) => a.weightKg - b.weightKg);
    sorted.forEach((product, index) => assert.equal(binarySearchProductByWeight(sorted, product.weightKg), index, product.sku));
  });
});
