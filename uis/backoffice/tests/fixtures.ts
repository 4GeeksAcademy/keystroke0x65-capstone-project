// Fixed test data from BRIEFING.md. Kept separate from src/data so demo data can grow
// without changing the expected values below.
import type { Carrier, Product, Shipment } from '../src/types/models.ts';

export function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    sku: 'SKU-1', name: 'Item', category: 'Fashion', weightKg: 1,
    dimensions: { lengthCm: 10, widthCm: 10, heightCm: 10 },
    warehouse: 'Zaragoza', stockQuantity: 10, minStockThreshold: 5,
    unitCostUSD: 10, isFragile: false, status: 'Active', ...overrides,
  };
}

export function makeShipment(overrides: Partial<Shipment> = {}): Shipment {
  return {
    id: 'SH-2024-8821', sku: 'LAPTOP-DELL-15', quantity: 1, origin: 'Zaragoza',
    destination: { city: 'Madrid', country: 'Spain', postalCode: '28001', distanceKm: 320 },
    priority: 'Express', declaredValueUSD: 650, carrier: null, status: 'Pending',
    createdAt: new Date('2024-03-15'), ...overrides,
  };
}

export const shoe = makeProduct({ sku: 'SHOE-BLK-42', name: 'Black Running Shoes - Size 42', weightKg: 0.8, dimensions: { lengthCm: 35, widthCm: 22, heightCm: 12 }, warehouse: 'Los Angeles', stockQuantity: 45, minStockThreshold: 20, unitCostUSD: 35 });
export const laptop = makeProduct({ sku: 'LAPTOP-DELL-15', name: 'Dell Laptop 15 inch', category: 'Electronics', weightKg: 2.3, dimensions: { lengthCm: 40, widthCm: 28, heightCm: 3 }, stockQuantity: 8, minStockThreshold: 10, unitCostUSD: 650, isFragile: true, status: 'Low stock' });
export const perfume = makeProduct({ sku: 'PERFUME-COCO-50', name: 'Coco Perfume 50ml', category: 'Cosmetics', weightKg: 0.3, dimensions: { lengthCm: 12, widthCm: 8, heightCm: 15 }, warehouse: 'Los Angeles', stockQuantity: 120, minStockThreshold: 30, unitCostUSD: 85, isFragile: true });
export const briefingProducts: Product[] = [shoe, laptop, perfume];

export const ups: Carrier = { id: 'CAR-UPS', name: 'UPS', operatesIn: ['United States'], baseRateUSD: 5, ratePerKgUSD: 1.2, ratePerKmUSD: 0.05, avgDeliveryDays: 3, onTimeRate: 88, maxWeightKg: 30, handlesFragile: true, acceptsPriority: ['Standard', 'Express'] };
export const seur: Carrier = { id: 'CAR-SEUR', name: 'SEUR', operatesIn: ['Spain'], baseRateUSD: 6.5, ratePerKgUSD: 1.5, ratePerKmUSD: 0.08, avgDeliveryDays: 2, onTimeRate: 92, maxWeightKg: 25, handlesFragile: true, acceptsPriority: ['Standard', 'Express', 'Same-day'] };
export const dhl: Carrier = { id: 'CAR-DHL', name: 'DHL Express', operatesIn: ['United States', 'Spain'], baseRateUSD: 12, ratePerKgUSD: 2, ratePerKmUSD: 0.1, avgDeliveryDays: 1, onTimeRate: 95, maxWeightKg: 50, handlesFragile: true, acceptsPriority: ['Express', 'Same-day'] };
export const briefingCarriers: Carrier[] = [ups, seur, dhl];

export const madridLaptop = makeShipment();
export const sfShoes = makeShipment({ id: 'SH-2024-8822', sku: 'SHOE-BLK-42', quantity: 2, origin: 'Los Angeles', destination: { city: 'San Francisco', country: 'United States', postalCode: '94105', distanceKm: 615 }, priority: 'Standard', declaredValueUSD: 70, carrier: 'UPS', status: 'In transit', createdAt: new Date('2024-03-16') });
export const bcnPerfume = makeShipment({ id: 'SH-2024-8823', sku: 'PERFUME-COCO-50', destination: { city: 'Barcelona', country: 'Spain', postalCode: '08001', distanceKm: 300 }, priority: 'Same-day', declaredValueUSD: 85, carrier: 'SEUR', status: 'Delivered', createdAt: new Date('2024-03-17') });
export const valenciaLaptop = makeShipment({ id: 'SH-2024-8824', destination: { city: 'Valencia', country: 'Spain', postalCode: '46001', distanceKm: 310 }, status: 'Assigned', createdAt: new Date('2024-03-18') });
export const seattleShoes = makeShipment({ id: 'SH-2024-8825', sku: 'SHOE-BLK-42', origin: 'Los Angeles', destination: { city: 'Seattle', country: 'United States', postalCode: '98101', distanceKm: 1545 }, declaredValueUSD: 35, carrier: 'DHL Express', status: 'Assigned', createdAt: new Date('2024-03-19') });
export const madridPerfume = makeShipment({ id: 'SH-2024-8826', sku: 'PERFUME-COCO-50', quantity: 2, destination: { city: 'Madrid', country: 'Spain', postalCode: '28013', distanceKm: 320 }, priority: 'Standard', declaredValueUSD: 170, carrier: 'SEUR', status: 'In transit', createdAt: new Date('2024-03-20') });
// The six shipments from the original src/index.ts demo.
export const demoShipments: Shipment[] = [madridLaptop, sfShoes, bcnPerfume, valenciaLaptop, seattleShoes, madridPerfume];
