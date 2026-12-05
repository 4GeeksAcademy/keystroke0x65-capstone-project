import type { Product, Shipment, Carrier, ShipmentStatus, ProductCategory, ShipmentPriority } from '../types/models.ts';
import { checkCarrier, checkProduct, checkShipment } from './validations.ts';

// Extra cost on top of the base price for faster deliveries
const PRIORITY_SURCHARGE_RATE: Record<ShipmentPriority, number> = {
    Standard: 0,
    Express: 0.3,
    "Same-day": 0.6
};

const MIN_SUITABLE_SCORE = 50;

// Calculates the total shipping cost based
export function calculateShippingCost(shipment: Shipment, product: Product, carrier: Carrier): number {

    checkCarrier(carrier);
    checkProduct(product);
    checkShipment(shipment);

    const baseCost = carrier.baseRateUSD
        + product.weightKg * carrier.ratePerKgUSD * shipment.quantity
        + shipment.destination.distanceKm * carrier.ratePerKmUSD;
    const totalCost = baseCost + PRIORITY_SURCHARGE_RATE[shipment.priority] * baseCost;

    return Number(totalCost.toFixed(2));
}

// Calculates a suitability score (0-100) for a carrier
export function scoreCarrierForShipment(carrier: Carrier, shipment: Shipment, product: Product): number {

    checkCarrier(carrier);
    checkProduct(product);
    checkShipment(shipment);

    const coversCountry = carrier.operatesIn.includes(shipment.destination.country) ? 20 : 0;
    const carriesWeight = product.weightKg * shipment.quantity <= carrier.maxWeightKg ? 20 : 0;
    const acceptsPriority = carrier.acceptsPriority.includes(shipment.priority) ? 15 : 0;
    const handlesFragility = !product.isFragile || carrier.handlesFragile ? 15 : 0;

    const suitabilityScore = coversCountry + carriesWeight + acceptsPriority + handlesFragility + carrier.onTimeRate * 0.3;

    return Number(suitabilityScore.toFixed(2));
}

//Returns the best carrier with its score and cost, or null if no suitable carrier found
export function selectBestCarrier(carriers: Carrier[], shipment: Shipment, product: Product): {carrier: Carrier, score: number, cost: number} | null {

    checkProduct(product);
    checkShipment(shipment);

    // Cheapest suitable carrier wins; on equal cost the higher score wins
    const suitableCarriers = carriers
        .map((carrier) => ({
            carrier,
            score: scoreCarrierForShipment(carrier, shipment, product),
            cost: calculateShippingCost(shipment, product, carrier)
        }))
        .filter((candidate) => candidate.score >= MIN_SUITABLE_SCORE)
        .sort((a, b) => a.cost - b.cost || b.score - a.score);

    return suitableCarriers[0] ?? null;
}

// Returns a count of products for each category
export function countProductsByCategory(products: Product[]): Record<ProductCategory, number> {

    const emptyCounts: Record<ProductCategory, number> = {
        Fashion: 0,
        Electronics: 0,
        Cosmetics: 0,
        Home: 0,
        Other: 0
    };

    return products.reduce((counts, product) => {
        if (product.category in counts) {
            counts[product.category]++;
        }
        return counts;
    }, emptyCounts);
}

// Returns the total value of all inventory, rounded to 2 dp
export function calculateTotalInventoryValue(products: Product[]): number {

    const totalValue = products.reduce((sum, product) => sum + product.stockQuantity * product.unitCostUSD, 0);

    return Number(totalValue.toFixed(2));
}

// Returns the average distance across all shipments
export function calculateAverageShipmentDistance(shipments: Shipment[]): number {

    if (shipments.length === 0) {
        return 0;
    }

    const totalDistance = shipments.reduce((sum, shipment) => sum + shipment.destination.distanceKm, 0);

    return Number((totalDistance / shipments.length).toFixed(2));
}

// Returns the shipment with the shortest distance (the first one on a tie), or null if there are none
export function findShortestShipment(shipments: Shipment[]): Shipment | null {

    if (shipments.length === 0) {
        return null;
    }

    return shipments.reduce((shortest, shipment) =>
        shipment.destination.distanceKm < shortest.destination.distanceKm ? shipment : shortest);
}

// Returns the shipment with the longest distance (the first one on a tie), or null if there are none
export function findLongestShipment(shipments: Shipment[]): Shipment | null {

    if (shipments.length === 0) {
        return null;
    }

    return shipments.reduce((longest, shipment) =>
        shipment.destination.distanceKm > longest.destination.distanceKm ? shipment : longest);
}

// Returns an object where keys are statuses and values are arrays of shipments
export function groupShipmentsByStatus(shipments: Shipment[]): Record<ShipmentStatus, Shipment[]> {

    const emptyGroups: Record<ShipmentStatus, Shipment[]> = {
        Pending: [],
        Assigned: [],
        "In transit": [],
        Delivered: [],
        Failed: []
    };

    return shipments.reduce((groups, shipment) => {
        if (shipment.status in groups) {
            groups[shipment.status].push(shipment);
        }
        return groups;
    }, emptyGroups);
}

// Finds the N most used carriers based on assigned shipments
export function findTopCarriers(shipments: Shipment[], topN: number): Array<{carrier: string, count: number}> {

    if (topN < 1) {
        throw new Error("topN can't be less than 1.");
    }

    // A Map keeps carriers in first-seen order, so ties stay in that order after sorting
    const countsByCarrier = shipments.reduce((counts, shipment) => {
        if (shipment.carrier) {
            counts.set(shipment.carrier, (counts.get(shipment.carrier) ?? 0) + 1);
        }
        return counts;
    }, new Map<string, number>());

    return [...countsByCarrier]
        .map(([carrier, count]) => ({ carrier, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, topN);
}
