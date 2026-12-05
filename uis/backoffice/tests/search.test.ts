import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { binarySearchProductByWeight, findProductBySKU, findShipmentById } from '../src/utils/search.ts';
import { briefingProducts, demoShipments, laptop, madridLaptop, makeProduct, makeShipment, perfume, shoe } from './fixtures.ts';

describe('findProductBySKU', () => {
  it('finds a product by exact SKU', () => {
    assert.equal(findProductBySKU(briefingProducts, 'SHOE-BLK-42'), shoe);
  });
  it('ignores case', () => {
    assert.equal(findProductBySKU(briefingProducts, 'shoe-blk-42'), shoe);
    assert.equal(findProductBySKU(briefingProducts, 'Laptop-Dell-15'), laptop);
  });
  it('returns null when not found', () => {
    assert.equal(findProductBySKU(briefingProducts, 'NOPE'), null);
  });
  it('returns null for an empty array', () => {
    assert.equal(findProductBySKU([], 'SHOE-BLK-42'), null);
  });
  it('does not hide records that fail validation', () => {
    const invalid = makeProduct({ sku: 'BAD-1', weightKg: 0 });
    assert.equal(findProductBySKU([invalid], 'BAD-1'), invalid);
  });
});

describe('findShipmentById', () => {
  it('finds a shipment by ID', () => {
    assert.equal(findShipmentById(demoShipments, 'SH-2024-8821'), madridLaptop);
  });
  it('returns null when not found', () => {
    assert.equal(findShipmentById(demoShipments, 'SH-0000'), null);
  });
  it('returns null for an empty array', () => {
    assert.equal(findShipmentById([], 'SH-2024-8821'), null);
  });
  it('does not hide records that fail validation', () => {
    const invalid = makeShipment({ id: 'SH-BAD', quantity: 0 });
    assert.equal(findShipmentById([invalid], 'SH-BAD'), invalid);
  });
});

describe('binarySearchProductByWeight', () => {
  const sortedBriefing = [...briefingProducts].sort((a, b) => a.weightKg - b.weightKg);
  const byWeight = [1, 2, 3, 4, 5, 6].map((weightKg) => makeProduct({ sku: `W${weightKg}`, weightKg }));

  it('finds each briefing product in a weight-sorted array', () => {
    assert.deepEqual(sortedBriefing, [perfume, shoe, laptop]);
    assert.equal(binarySearchProductByWeight(sortedBriefing, 0.3), 0);
    assert.equal(binarySearchProductByWeight(sortedBriefing, 0.8), 1);
    assert.equal(binarySearchProductByWeight(sortedBriefing, 2.3), 2);
  });
  it('finds every element in an even-length array', () => {
    for (let weight = 1; weight <= 6; weight++) {
      assert.equal(binarySearchProductByWeight(byWeight, weight), weight - 1, `weight ${weight}`);
    }
  });
  it('finds every element in an odd-length array', () => {
    const seven = [...byWeight, makeProduct({ sku: 'W7', weightKg: 7 })];
    for (let weight = 1; weight <= 7; weight++) {
      assert.equal(binarySearchProductByWeight(seven, weight), weight - 1, `weight ${weight}`);
    }
  });
  it('finds every element in a 100-item array', () => {
    const hundred = Array.from({ length: 100 }, (_, i) => makeProduct({ sku: `H${i}`, weightKg: (i + 1) / 2 }));
    for (let i = 0; i < 100; i++) {
      assert.equal(binarySearchProductByWeight(hundred, (i + 1) / 2), i);
    }
  });
  it('returns -1 for weights above, below and between the stored ones', () => {
    assert.equal(binarySearchProductByWeight(byWeight, 7), -1);
    assert.equal(binarySearchProductByWeight(byWeight, 0.5), -1);
    assert.equal(binarySearchProductByWeight(byWeight, 3.5), -1);
    assert.equal(binarySearchProductByWeight(sortedBriefing, 69), -1);
  });
  it('handles a single-element array', () => {
    assert.equal(binarySearchProductByWeight([shoe], 0.8), 0);
    assert.equal(binarySearchProductByWeight([shoe], 1), -1);
  });
  it('returns -1 for an empty array', () => {
    assert.equal(binarySearchProductByWeight([], 1), -1);
  });
  it('returns -1 for a weight of zero or less', () => {
    assert.equal(binarySearchProductByWeight(byWeight, 0), -1);
    assert.equal(binarySearchProductByWeight(byWeight, -2), -1);
  });
});
