import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Carrier, Product, Shipment } from '../src/types/models.ts';
import { checkCarrier, checkProduct, checkShipment, validateCarrier, validateProduct, validateShipment } from '../src/utils/validations.ts';
import { briefingCarriers, briefingProducts, demoShipments, madridLaptop, makeProduct, makeShipment, ups } from './fixtures.ts';

const VALID = { valid: true, errors: [] };

describe('validateProduct', () => {
  it('accepts every briefing product', () => {
    for (const product of briefingProducts) assert.deepEqual(validateProduct(product), VALID, product.sku);
  });
  it('rejects an empty SKU', () => {
    assert.ok(validateProduct(makeProduct({ sku: '' })).errors.includes('sku must not be empty'));
  });
  it('rejects a whitespace-only SKU', () => {
    const result = validateProduct(makeProduct({ sku: '   ' }));
    assert.equal(result.valid, false);
    assert.ok(result.errors.includes('sku must not be empty'));
  });
  it('enforces weightKg > 0 and <= 100 at the boundaries', () => {
    assert.equal(validateProduct(makeProduct({ weightKg: 0 })).valid, false);
    assert.equal(validateProduct(makeProduct({ weightKg: 0.01 })).valid, true);
    assert.equal(validateProduct(makeProduct({ weightKg: 100 })).valid, true);
    assert.equal(validateProduct(makeProduct({ weightKg: 100.01 })).valid, false);
  });
  it('enforces every dimension > 0 and <= 200', () => {
    for (const side of ['lengthCm', 'widthCm', 'heightCm'] as const) {
      const base = { lengthCm: 10, widthCm: 10, heightCm: 10 };
      assert.equal(validateProduct(makeProduct({ dimensions: { ...base, [side]: 0 } })).valid, false, `${side} 0`);
      assert.equal(validateProduct(makeProduct({ dimensions: { ...base, [side]: 200 } })).valid, true, `${side} 200`);
      assert.equal(validateProduct(makeProduct({ dimensions: { ...base, [side]: 201 } })).valid, false, `${side} 201`);
    }
  });
  it('allows zero stock and threshold but not negatives', () => {
    assert.equal(validateProduct(makeProduct({ stockQuantity: 0, minStockThreshold: 0 })).valid, true);
    assert.ok(validateProduct(makeProduct({ stockQuantity: -1 })).errors.includes('stockQuantity must be >= 0'));
    assert.ok(validateProduct(makeProduct({ minStockThreshold: -1 })).errors.includes('minStockThreshold must be >= 0'));
  });
  it('rejects a unit cost of zero', () => {
    assert.ok(validateProduct(makeProduct({ unitCostUSD: 0 })).errors.includes('unitCostUSD must be > 0'));
  });
  it('reports every broken rule at once', () => {
    const result = validateProduct(makeProduct({ sku: '', weightKg: 0, stockQuantity: -1, unitCostUSD: 0 }));
    assert.equal(result.errors.length, 4);
  });
  it('rejects NaN and Infinity numbers', () => {
    for (const field of ['weightKg', 'stockQuantity', 'minStockThreshold', 'unitCostUSD'] as const) {
      assert.equal(validateProduct(makeProduct({ [field]: NaN })).valid, false, field);
    }
    assert.equal(validateProduct(makeProduct({ weightKg: Infinity })).valid, false);
    assert.equal(validateProduct(makeProduct({ dimensions: { lengthCm: NaN, widthCm: 1, heightCm: 1 } })).valid, false);
  });
  it('returns invalid instead of throwing for null or missing dimensions', () => {
    assert.deepEqual(validateProduct(null as unknown as Product), { valid: false, errors: ['product is required'] });
    assert.ok(validateProduct(makeProduct({ dimensions: undefined as unknown as Product['dimensions'] })).errors.includes('dimensions are required'));
  });
});

describe('validateShipment', () => {
  it('accepts every demo shipment', () => {
    for (const shipment of demoShipments) assert.deepEqual(validateShipment(shipment), VALID, shipment.id);
  });
  it('rejects a quantity of zero', () => {
    assert.ok(validateShipment(makeShipment({ quantity: 0 })).errors.includes('quantity must be > 0'));
  });
  it('rejects a declared value of zero', () => {
    assert.ok(validateShipment(makeShipment({ declaredValueUSD: 0 })).errors.includes('declaredValueUSD must be > 0'));
  });
  it('accepts a distance of zero and rejects a negative one', () => {
    assert.equal(validateShipment(makeShipment({ destination: { ...madridLaptop.destination, distanceKm: 0 } })).valid, true);
    assert.ok(validateShipment(makeShipment({ destination: { ...madridLaptop.destination, distanceKm: -1 } })).errors.includes('distanceKm must be >= 0'));
  });
  it('rejects NaN numbers', () => {
    assert.equal(validateShipment(makeShipment({ quantity: NaN })).valid, false);
    assert.equal(validateShipment(makeShipment({ declaredValueUSD: NaN })).valid, false);
    assert.equal(validateShipment(makeShipment({ destination: { ...madridLaptop.destination, distanceKm: NaN } })).valid, false);
  });
  it('returns invalid instead of throwing for null or missing destination', () => {
    assert.deepEqual(validateShipment(null as unknown as Shipment), { valid: false, errors: ['shipment is required'] });
    assert.ok(validateShipment(makeShipment({ destination: null as unknown as Shipment['destination'] })).errors.includes('destination is required'));
  });
});

describe('validateCarrier', () => {
  it('accepts every briefing carrier', () => {
    for (const carrier of briefingCarriers) assert.deepEqual(validateCarrier(carrier), VALID, carrier.id);
  });
  it('allows zero rates but not negative ones', () => {
    assert.equal(validateCarrier({ ...ups, baseRateUSD: 0, ratePerKgUSD: 0, ratePerKmUSD: 0 }).valid, true);
    for (const field of ['baseRateUSD', 'ratePerKgUSD', 'ratePerKmUSD'] as const) {
      assert.ok(validateCarrier({ ...ups, [field]: -1 }).errors.includes(`${field} must be >= 0`), field);
    }
  });
  it('reports a bad avgDeliveryDays only once', () => {
    const result = validateCarrier({ ...ups, avgDeliveryDays: 0 });
    assert.deepEqual(result.errors, ['avgDeliveryDays must be > 0']);
  });
  it('keeps onTimeRate between 0 and 100 inclusive', () => {
    assert.equal(validateCarrier({ ...ups, onTimeRate: 0 }).valid, true);
    assert.equal(validateCarrier({ ...ups, onTimeRate: 100 }).valid, true);
    assert.equal(validateCarrier({ ...ups, onTimeRate: 100.1 }).valid, false);
    assert.equal(validateCarrier({ ...ups, onTimeRate: -0.1 }).valid, false);
  });
  it('rejects a maxWeightKg of zero', () => {
    assert.ok(validateCarrier({ ...ups, maxWeightKg: 0 }).errors.includes('maxWeightKg must be > 0'));
  });
  it('requires at least one country', () => {
    assert.ok(validateCarrier({ ...ups, operatesIn: [] }).errors.includes('operatesIn must contain at least 1 country'));
    assert.equal(validateCarrier({ ...ups, operatesIn: undefined as unknown as Carrier['operatesIn'] }).valid, false);
  });
  it('rejects NaN numbers', () => {
    for (const field of ['baseRateUSD', 'ratePerKgUSD', 'ratePerKmUSD', 'avgDeliveryDays', 'onTimeRate', 'maxWeightKg'] as const) {
      assert.equal(validateCarrier({ ...ups, [field]: NaN }).valid, false, field);
    }
  });
  it('returns invalid instead of throwing for null', () => {
    assert.deepEqual(validateCarrier(null as unknown as Carrier), { valid: false, errors: ['carrier is required'] });
  });
});

describe('check functions', () => {
  it('do nothing for valid records', () => {
    assert.doesNotThrow(() => checkProduct(briefingProducts[0]));
    assert.doesNotThrow(() => checkShipment(madridLaptop));
    assert.doesNotThrow(() => checkCarrier(ups));
  });
  it('throw with every error message for invalid records', () => {
    assert.throws(() => checkProduct(makeProduct({ sku: '', weightKg: 0 })), /Product invalid: sku must not be empty, weightKg must be > 0 and <= 100/);
    assert.throws(() => checkShipment(makeShipment({ quantity: 0 })), /Shipment invalid: quantity must be > 0/);
    assert.throws(() => checkCarrier({ ...ups, onTimeRate: 101 }), /Carrier invalid: onTimeRate must be between 0 and 100/);
  });
});

describe('validateShipment createdAt', () => {
  const now = new Date('2024-04-01T12:00:00Z');
  it('accepts a past or current creation date', () => {
    assert.deepEqual(validateShipment(makeShipment({ createdAt: new Date('2024-03-15') }), now), VALID);
    assert.deepEqual(validateShipment(makeShipment({ createdAt: now }), now), VALID);
  });
  it('rejects a creation date in the future', () => {
    assert.deepEqual(validateShipment(makeShipment({ createdAt: new Date('2024-04-02') }), now).errors, ['createdAt must not be in the future']);
  });
  it('rejects an invalid date', () => {
    assert.deepEqual(validateShipment(makeShipment({ createdAt: new Date('not a date') }), now).errors, ['createdAt must be a valid date']);
  });
  it('rejects a missing or non-Date createdAt', () => {
    assert.deepEqual(validateShipment(makeShipment({ createdAt: undefined as unknown as Date }), now).errors, ['createdAt must be a valid date']);
    assert.deepEqual(validateShipment(makeShipment({ createdAt: '2024-03-15' as unknown as Date }), now).errors, ['createdAt must be a valid date']);
  });
  it('compares against the real clock when no date is passed', () => {
    assert.deepEqual(validateShipment(makeShipment({ createdAt: new Date(Date.now() + 86_400_000) })).errors, ['createdAt must not be in the future']);
    assert.deepEqual(validateShipment(makeShipment({ createdAt: new Date('2024-03-15') })), VALID);
  });
  it('makes checkShipment throw for a future date', () => {
    assert.throws(() => checkShipment(makeShipment({ createdAt: new Date(Date.now() + 86_400_000) })), /createdAt must not be in the future/);
  });
});
