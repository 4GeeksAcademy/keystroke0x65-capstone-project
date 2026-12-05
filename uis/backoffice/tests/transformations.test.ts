import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateAverageShipmentDistance, calculateShippingCost, calculateTotalInventoryValue, countProductsByCategory, findLongestShipment, findShortestShipment, findTopCarriers, groupShipmentsByStatus, scoreCarrierForShipment, selectBestCarrier } from '../src/utils/transformations.ts';
import { bcnPerfume, briefingCarriers, briefingProducts, demoShipments, dhl, laptop, madridLaptop, madridPerfume, makeShipment, perfume, seattleShoes, seur, sfShoes, shoe, ups, valenciaLaptop } from './fixtures.ts';

describe('calculateShippingCost', () => {
  it('adds base, weight and distance, then the Express +30% surcharge', () => {
    // (5 + 2.3*1.2*1 + 320*0.05) * 1.3 = 30.888
    assert.equal(calculateShippingCost(madridLaptop, laptop, ups), 30.89);
  });
  it('applies Express to a high base rate (DHL)', () => {
    // (12 + 4.6 + 32) * 1.3 = 63.18
    assert.equal(calculateShippingCost(madridLaptop, laptop, dhl), 63.18);
  });
  it('adds no surcharge for Standard and multiplies weight by quantity', () => {
    // 5 + 0.8*1.2*2 + 615*0.05 = 37.67
    assert.equal(calculateShippingCost(sfShoes, shoe, ups), 37.67);
  });
  it('applies the Same-day +60% surcharge', () => {
    // (6.5 + 0.45 + 24) * 1.6 = 49.52
    assert.equal(calculateShippingCost(bcnPerfume, perfume, seur), 49.52);
  });
  it('charges only the base rate for a zero-distance, zero-rate trip', () => {
    const local = makeShipment({ priority: 'Standard', destination: { ...madridLaptop.destination, distanceKm: 0 } });
    assert.equal(calculateShippingCost(local, laptop, { ...ups, ratePerKgUSD: 0 }), 5);
  });
  it('throws when the carrier is invalid', () => {
    assert.throws(() => calculateShippingCost(madridLaptop, laptop, { ...ups, maxWeightKg: 0 }), /Carrier invalid/);
  });
  it('throws when the shipment is invalid', () => {
    assert.throws(() => calculateShippingCost(makeShipment({ quantity: 0 }), laptop, ups), /Shipment invalid/);
  });
});

describe('scoreCarrierForShipment', () => {
  it('gives full points except reliability when everything matches (SEUR)', () => {
    // 20 + 20 + 15 + 15 + 92*0.3
    assert.equal(scoreCarrierForShipment(seur, madridLaptop, laptop), 97.6);
  });
  it('scores DHL for the Madrid laptop', () => {
    assert.equal(scoreCarrierForShipment(dhl, madridLaptop, laptop), 98.5);
  });
  it('gives no country points when the carrier does not operate there (UPS in Spain)', () => {
    assert.equal(scoreCarrierForShipment(ups, madridLaptop, laptop), 76.4);
  });
  it('gives no fragile points for a fragile product with a carrier that cannot handle it', () => {
    assert.equal(scoreCarrierForShipment({ ...seur, handlesFragile: false }, madridLaptop, laptop), 82.6);
  });
  it('gives fragile points to any carrier for a non-fragile product', () => {
    // 20 + 20 + 15 + 15 + 88*0.3
    assert.equal(scoreCarrierForShipment({ ...ups, handlesFragile: false }, sfShoes, shoe), 96.4);
  });
  it('gives no weight points when total weight exceeds the carrier maximum', () => {
    assert.equal(scoreCarrierForShipment(seur, makeShipment({ quantity: 20 }), laptop), 77.6);
  });
  it('gives no priority points when the carrier does not accept the priority', () => {
    // UPS does not do Same-day: 0 + 20 + 0 + 15 + 26.4
    assert.equal(scoreCarrierForShipment(ups, bcnPerfume, perfume), 61.4);
  });
  it('scores 30 points at most for reliability', () => {
    const perfect = { ...seur, onTimeRate: 100 };
    assert.equal(scoreCarrierForShipment(perfect, madridLaptop, laptop), 100);
  });
});

describe('selectBestCarrier', () => {
  it('follows the briefing literally: cheapest carrier scoring at least 50', () => {
    const best = selectBestCarrier(briefingCarriers, madridLaptop, laptop);
    assert.ok(best);
    assert.equal(best.carrier, ups);
    assert.equal(best.score, 76.4);
    assert.equal(best.cost, 30.89);
  });
  it('skips carriers scoring under 50 even when they are cheapest', () => {
    const cheapButUnsuitable = { ...seur, id: 'CAR-CHEAP', baseRateUSD: 0, ratePerKgUSD: 0, ratePerKmUSD: 0, operatesIn: ['United States' as const], maxWeightKg: 1, acceptsPriority: ['Standard' as const], handlesFragile: false };
    const best = selectBestCarrier([cheapButUnsuitable, seur], madridLaptop, laptop);
    assert.equal(best?.carrier, seur);
  });
  it('returns null when every carrier scores under 50', () => {
    const weak = { ...seur, operatesIn: ['United States' as const], maxWeightKg: 1, acceptsPriority: ['Standard' as const], handlesFragile: false, onTimeRate: 10 };
    assert.equal(selectBestCarrier([weak], madridLaptop, laptop), null);
  });
  it('returns null for an empty carrier list', () => {
    assert.equal(selectBestCarrier([], madridLaptop, laptop), null);
  });
});

describe('countProductsByCategory', () => {
  it('counts every category, including empty ones', () => {
    assert.deepEqual(countProductsByCategory(briefingProducts), { Fashion: 1, Electronics: 1, Cosmetics: 1, Home: 0, Other: 0 });
  });
  it('returns all zeros for an empty array', () => {
    assert.deepEqual(countProductsByCategory([]), { Fashion: 0, Electronics: 0, Cosmetics: 0, Home: 0, Other: 0 });
  });
});

describe('calculateTotalInventoryValue', () => {
  it('sums stockQuantity * unitCostUSD', () => {
    // 45*35 + 8*650 + 120*85
    assert.equal(calculateTotalInventoryValue(briefingProducts), 16975);
  });
  it('rounds to 2 decimals', () => {
    assert.equal(calculateTotalInventoryValue([{ ...shoe, stockQuantity: 3, unitCostUSD: 0.333 }]), 1);
  });
  it('returns 0 for an empty array', () => {
    assert.equal(calculateTotalInventoryValue([]), 0);
  });
});

describe('calculateAverageShipmentDistance', () => {
  it('averages destination distance, rounded to 2 decimals', () => {
    // (320 + 615 + 300 + 310 + 1545 + 320) / 6
    assert.equal(calculateAverageShipmentDistance(demoShipments), 568.33);
  });
  it('returns the distance itself for a single shipment', () => {
    assert.equal(calculateAverageShipmentDistance([sfShoes]), 615);
  });
  it('returns 0 for an empty array', () => {
    assert.equal(calculateAverageShipmentDistance([]), 0);
  });
});

describe('groupShipmentsByStatus', () => {
  it('puts each shipment in its status group', () => {
    assert.deepEqual(groupShipmentsByStatus(demoShipments), {
      Pending: [madridLaptop],
      Assigned: [valenciaLaptop, seattleShoes],
      'In transit': [sfShoes, madridPerfume],
      Delivered: [bcnPerfume],
      Failed: [],
    });
  });
  it('returns empty groups for an empty array', () => {
    assert.deepEqual(groupShipmentsByStatus([]), { Pending: [], Assigned: [], 'In transit': [], Delivered: [], Failed: [] });
  });
});

describe('findTopCarriers', () => {
  it('ranks carriers by shipment count, ignoring null carriers', () => {
    assert.deepEqual(findTopCarriers(demoShipments, 3), [
      { carrier: 'SEUR', count: 2 },
      { carrier: 'UPS', count: 1 },
      { carrier: 'DHL Express', count: 1 },
    ]);
  });
  it('returns only the top N', () => {
    assert.deepEqual(findTopCarriers(demoShipments, 1), [{ carrier: 'SEUR', count: 2 }]);
  });
  it('returns every carrier when N exceeds the number of carriers', () => {
    assert.equal(findTopCarriers(demoShipments, 10).length, 3);
  });
  it('returns [] for an empty array', () => {
    assert.deepEqual(findTopCarriers([], 3), []);
  });
  it('returns [] when no shipment has a carrier', () => {
    assert.deepEqual(findTopCarriers([madridLaptop, valenciaLaptop], 3), []);
  });
  it('throws when N is less than 1', () => {
    assert.throws(() => findTopCarriers(demoShipments, 0), /topN/);
  });
});

describe('findShortestShipment', () => {
  it('returns the shipment with the smallest distance', () => {
    assert.equal(findShortestShipment(demoShipments), bcnPerfume);
  });
  it('returns the first one when several tie', () => {
    const near = makeShipment({ id: 'NEAR-1', destination: { city: 'Huesca', country: 'Spain', postalCode: '22001', distanceKm: 70 } });
    const nearToo = makeShipment({ id: 'NEAR-2', destination: { city: 'Teruel', country: 'Spain', postalCode: '44001', distanceKm: 70 } });
    assert.equal(findShortestShipment([madridLaptop, near, nearToo]), near);
  });
  it('handles a distance of 0 km', () => {
    const local = makeShipment({ id: 'LOCAL', destination: { city: 'Zaragoza', country: 'Spain', postalCode: '50001', distanceKm: 0 } });
    assert.equal(findShortestShipment([madridLaptop, local]), local);
  });
  it('returns null for an empty array', () => {
    assert.equal(findShortestShipment([]), null);
  });
  it('does not change the input array', () => {
    const shipments = [...demoShipments];
    findShortestShipment(shipments);
    assert.deepEqual(shipments, demoShipments);
  });
});

describe('findLongestShipment', () => {
  it('returns the shipment with the largest distance', () => {
    assert.equal(findLongestShipment(demoShipments), seattleShoes);
  });
  it('returns the first one when several tie', () => {
    const far = makeShipment({ id: 'FAR-1', destination: { city: 'Miami', country: 'United States', postalCode: '33101', distanceKm: 4000 } });
    const farToo = makeShipment({ id: 'FAR-2', destination: { city: 'Boston', country: 'United States', postalCode: '02101', distanceKm: 4000 } });
    assert.equal(findLongestShipment([madridLaptop, far, farToo]), far);
  });
  it('returns the only shipment in a one-item array', () => {
    assert.equal(findLongestShipment([sfShoes]), sfShoes);
    assert.equal(findShortestShipment([sfShoes]), sfShoes);
  });
  it('returns null for an empty array', () => {
    assert.equal(findLongestShipment([]), null);
  });
});
