// Demo records for the CLI, the page and the tests. The first three products and carriers
// are the BRIEFING.md samples, unchanged; the first six shipments come from the original demo.
import type { Carrier, Product, Shipment } from '../types/models.ts';
import type { Dataset } from '../commands/types.ts';

export const sampleProducts: Product[] = [
  { sku: 'SHOE-BLK-42', name: 'Black Running Shoes - Size 42', category: 'Fashion', weightKg: 0.8, dimensions: { lengthCm: 35, widthCm: 22, heightCm: 12 }, warehouse: 'Los Angeles', stockQuantity: 45, minStockThreshold: 20, unitCostUSD: 35, isFragile: false, status: 'Active' },
  { sku: 'LAPTOP-DELL-15', name: 'Dell Laptop 15 inch', category: 'Electronics', weightKg: 2.3, dimensions: { lengthCm: 40, widthCm: 28, heightCm: 3 }, warehouse: 'Zaragoza', stockQuantity: 8, minStockThreshold: 10, unitCostUSD: 650, isFragile: true, status: 'Low stock' },
  { sku: 'PERFUME-COCO-50', name: 'Coco Perfume 50ml', category: 'Cosmetics', weightKg: 0.3, dimensions: { lengthCm: 12, widthCm: 8, heightCm: 15 }, warehouse: 'Los Angeles', stockQuantity: 120, minStockThreshold: 30, unitCostUSD: 85, isFragile: true, status: 'Active' },
  { sku: 'JACKET-DEN-M', name: 'Denim Jacket - Size M', category: 'Fashion', weightKg: 1.1, dimensions: { lengthCm: 45, widthCm: 35, heightCm: 6 }, warehouse: 'Zaragoza', stockQuantity: 60, minStockThreshold: 25, unitCostUSD: 48, isFragile: false, status: 'Active' },
  { sku: 'DRESS-SLK-S', name: 'Silk Evening Dress - Size S', category: 'Fashion', weightKg: 0.45, dimensions: { lengthCm: 40, widthCm: 30, heightCm: 5 }, warehouse: 'Los Angeles', stockQuantity: 12, minStockThreshold: 15, unitCostUSD: 120, isFragile: false, status: 'Low stock' },
  { sku: 'SNEAK-WHT-40', name: 'White Leather Sneakers - Size 40', category: 'Fashion', weightKg: 0.95, dimensions: { lengthCm: 33, widthCm: 21, heightCm: 12 }, warehouse: 'Zaragoza', stockQuantity: 0, minStockThreshold: 10, unitCostUSD: 55, isFragile: false, status: 'Out of stock' },
  { sku: 'PHONE-PIX-8', name: 'Pixel 8 Smartphone', category: 'Electronics', weightKg: 0.2, dimensions: { lengthCm: 18, widthCm: 10, heightCm: 6 }, warehouse: 'Los Angeles', stockQuantity: 34, minStockThreshold: 15, unitCostUSD: 499, isFragile: true, status: 'Active' },
  { sku: 'HDPH-SNY-XM5', name: 'Sony WH-1000XM5 Headphones', category: 'Electronics', weightKg: 0.25, dimensions: { lengthCm: 27, widthCm: 21, heightCm: 9 }, warehouse: 'Zaragoza', stockQuantity: 22, minStockThreshold: 10, unitCostUSD: 280, isFragile: true, status: 'Active' },
  { sku: 'MON-LG-27', name: 'LG 27 inch Monitor', category: 'Electronics', weightKg: 6.4, dimensions: { lengthCm: 70, widthCm: 50, heightCm: 15 }, warehouse: 'Los Angeles', stockQuantity: 5, minStockThreshold: 8, unitCostUSD: 230, isFragile: true, status: 'Low stock' },
  { sku: 'CREAM-NIV-200', name: 'Nivea Body Cream 200ml', category: 'Cosmetics', weightKg: 0.22, dimensions: { lengthCm: 15, widthCm: 6, heightCm: 6 }, warehouse: 'Zaragoza', stockQuantity: 300, minStockThreshold: 50, unitCostUSD: 6.5, isFragile: false, status: 'Active' },
  { sku: 'LIPST-RED-01', name: 'Matte Red Lipstick', category: 'Cosmetics', weightKg: 0.05, dimensions: { lengthCm: 9, widthCm: 3, heightCm: 3 }, warehouse: 'Los Angeles', stockQuantity: 0, minStockThreshold: 40, unitCostUSD: 14, isFragile: false, status: 'Out of stock' },
  { sku: 'LAMP-OAK-01', name: 'Oak Desk Lamp', category: 'Home', weightKg: 1.8, dimensions: { lengthCm: 50, widthCm: 20, heightCm: 20 }, warehouse: 'Zaragoza', stockQuantity: 18, minStockThreshold: 6, unitCostUSD: 42, isFragile: true, status: 'Active' },
  { sku: 'MUG-CER-350', name: 'Ceramic Mug 350ml', category: 'Home', weightKg: 0.35, dimensions: { lengthCm: 12, widthCm: 9, heightCm: 10 }, warehouse: 'Los Angeles', stockQuantity: 150, minStockThreshold: 40, unitCostUSD: 9, isFragile: true, status: 'Active' },
  { sku: 'RUG-WOOL-160', name: 'Wool Rug 160x230', category: 'Home', weightKg: 7.5, dimensions: { lengthCm: 160, widthCm: 40, heightCm: 40 }, warehouse: 'Zaragoza', stockQuantity: 7, minStockThreshold: 5, unitCostUSD: 189, isFragile: false, status: 'Active' },
  { sku: 'YOGA-MAT-6', name: 'Yoga Mat 6mm', category: 'Other', weightKg: 1.2, dimensions: { lengthCm: 65, widthCm: 15, heightCm: 15 }, warehouse: 'Los Angeles', stockQuantity: 40, minStockThreshold: 15, unitCostUSD: 25, isFragile: false, status: 'Active' },
  { sku: 'GIFT-CARD-50', name: 'Gift Card Pack', category: 'Other', weightKg: 0.1, dimensions: { lengthCm: 15, widthCm: 10, heightCm: 1 }, warehouse: 'Zaragoza', stockQuantity: 500, minStockThreshold: 100, unitCostUSD: 2, isFragile: false, status: 'Discontinued' },
];

export const sampleCarriers: Carrier[] = [
  { id: 'CAR-UPS', name: 'UPS', operatesIn: ['United States'], baseRateUSD: 5, ratePerKgUSD: 1.2, ratePerKmUSD: 0.05, avgDeliveryDays: 3, onTimeRate: 88, maxWeightKg: 30, handlesFragile: true, acceptsPriority: ['Standard', 'Express'] },
  { id: 'CAR-SEUR', name: 'SEUR', operatesIn: ['Spain'], baseRateUSD: 6.5, ratePerKgUSD: 1.5, ratePerKmUSD: 0.08, avgDeliveryDays: 2, onTimeRate: 92, maxWeightKg: 25, handlesFragile: true, acceptsPriority: ['Standard', 'Express', 'Same-day'] },
  { id: 'CAR-DHL', name: 'DHL Express', operatesIn: ['United States', 'Spain'], baseRateUSD: 12, ratePerKgUSD: 2, ratePerKmUSD: 0.1, avgDeliveryDays: 1, onTimeRate: 95, maxWeightKg: 50, handlesFragile: true, acceptsPriority: ['Express', 'Same-day'] },
  { id: 'CAR-FEDEX', name: 'FedEx', operatesIn: ['United States'], baseRateUSD: 6, ratePerKgUSD: 1.1, ratePerKmUSD: 0.06, avgDeliveryDays: 2, onTimeRate: 90, maxWeightKg: 68, handlesFragile: true, acceptsPriority: ['Standard', 'Express', 'Same-day'] },
  { id: 'CAR-MRW', name: 'MRW', operatesIn: ['Spain'], baseRateUSD: 4.5, ratePerKgUSD: 1.3, ratePerKmUSD: 0.07, avgDeliveryDays: 2, onTimeRate: 86, maxWeightKg: 40, handlesFragile: false, acceptsPriority: ['Standard', 'Express'] },
  { id: 'CAR-LACOURIER', name: 'LA Courier Co.', operatesIn: ['United States'], baseRateUSD: 3, ratePerKgUSD: 0.9, ratePerKmUSD: 0.12, avgDeliveryDays: 1, onTimeRate: 82, maxWeightKg: 15, handlesFragile: false, acceptsPriority: ['Express', 'Same-day'] },
  { id: 'CAR-ZGZRAPIDO', name: 'Zaragoza Rapido', operatesIn: ['Spain'], baseRateUSD: 2.5, ratePerKgUSD: 0.8, ratePerKmUSD: 0.15, avgDeliveryDays: 1, onTimeRate: 79, maxWeightKg: 20, handlesFragile: true, acceptsPriority: ['Standard', 'Same-day'] },
];

export const sampleShipments: Shipment[] = [
  { id: 'SH-2024-8821', sku: 'LAPTOP-DELL-15', quantity: 1, origin: 'Zaragoza', destination: { city: 'Madrid', country: 'Spain', postalCode: '28001', distanceKm: 320 }, priority: 'Express', declaredValueUSD: 650, carrier: null, status: 'Pending', createdAt: new Date('2024-03-15') },
  { id: 'SH-2024-8822', sku: 'SHOE-BLK-42', quantity: 2, origin: 'Los Angeles', destination: { city: 'San Francisco', country: 'United States', postalCode: '94105', distanceKm: 615 }, priority: 'Standard', declaredValueUSD: 70, carrier: 'UPS', status: 'In transit', createdAt: new Date('2024-03-16') },
  { id: 'SH-2024-8823', sku: 'PERFUME-COCO-50', quantity: 1, origin: 'Zaragoza', destination: { city: 'Barcelona', country: 'Spain', postalCode: '08001', distanceKm: 300 }, priority: 'Same-day', declaredValueUSD: 85, carrier: 'SEUR', status: 'Delivered', createdAt: new Date('2024-03-17') },
  { id: 'SH-2024-8824', sku: 'LAPTOP-DELL-15', quantity: 1, origin: 'Zaragoza', destination: { city: 'Valencia', country: 'Spain', postalCode: '46001', distanceKm: 310 }, priority: 'Express', declaredValueUSD: 650, carrier: null, status: 'Assigned', createdAt: new Date('2024-03-18') },
  { id: 'SH-2024-8825', sku: 'SHOE-BLK-42', quantity: 1, origin: 'Los Angeles', destination: { city: 'Seattle', country: 'United States', postalCode: '98101', distanceKm: 1545 }, priority: 'Express', declaredValueUSD: 35, carrier: 'DHL Express', status: 'Assigned', createdAt: new Date('2024-03-19') },
  { id: 'SH-2024-8826', sku: 'PERFUME-COCO-50', quantity: 2, origin: 'Zaragoza', destination: { city: 'Madrid', country: 'Spain', postalCode: '28013', distanceKm: 320 }, priority: 'Standard', declaredValueUSD: 170, carrier: 'SEUR', status: 'In transit', createdAt: new Date('2024-03-20') },
  { id: 'SH-2024-8827', sku: 'PHONE-PIX-8', quantity: 1, origin: 'Los Angeles', destination: { city: 'Los Angeles', country: 'United States', postalCode: '90012', distanceKm: 25 }, priority: 'Same-day', declaredValueUSD: 499, carrier: 'LA Courier Co.', status: 'Delivered', createdAt: new Date('2024-03-21') },
  { id: 'SH-2024-8828', sku: 'MON-LG-27', quantity: 2, origin: 'Los Angeles', destination: { city: 'Phoenix', country: 'United States', postalCode: '85004', distanceKm: 600 }, priority: 'Standard', declaredValueUSD: 460, carrier: 'FedEx', status: 'In transit', createdAt: new Date('2024-03-22') },
  { id: 'SH-2024-8829', sku: 'CREAM-NIV-200', quantity: 10, origin: 'Zaragoza', destination: { city: 'Bilbao', country: 'Spain', postalCode: '48001', distanceKm: 300 }, priority: 'Standard', declaredValueUSD: 65, carrier: 'MRW', status: 'Delivered', createdAt: new Date('2024-03-22') },
  { id: 'SH-2024-8830', sku: 'LAMP-OAK-01', quantity: 1, origin: 'Zaragoza', destination: { city: 'Zaragoza', country: 'Spain', postalCode: '50001', distanceKm: 8 }, priority: 'Same-day', declaredValueUSD: 42, carrier: 'Zaragoza Rapido', status: 'Delivered', createdAt: new Date('2024-03-23') },
  { id: 'SH-2024-8831', sku: 'HDPH-SNY-XM5', quantity: 1, origin: 'Zaragoza', destination: { city: 'Sevilla', country: 'Spain', postalCode: '41001', distanceKm: 860 }, priority: 'Express', declaredValueUSD: 280, carrier: 'SEUR', status: 'Failed', createdAt: new Date('2024-03-24') },
  { id: 'SH-2024-8832', sku: 'JACKET-DEN-M', quantity: 3, origin: 'Zaragoza', destination: { city: 'Madrid', country: 'Spain', postalCode: '28004', distanceKm: 320 }, priority: 'Standard', declaredValueUSD: 144, carrier: null, status: 'Pending', createdAt: new Date('2024-03-25') },
  { id: 'SH-2024-8833', sku: 'MUG-CER-350', quantity: 6, origin: 'Los Angeles', destination: { city: 'San Diego', country: 'United States', postalCode: '92101', distanceKm: 195 }, priority: 'Standard', declaredValueUSD: 54, carrier: 'UPS', status: 'Delivered', createdAt: new Date('2024-03-25') },
  { id: 'SH-2024-8834', sku: 'YOGA-MAT-6', quantity: 2, origin: 'Los Angeles', destination: { city: 'Las Vegas', country: 'United States', postalCode: '89101', distanceKm: 435 }, priority: 'Express', declaredValueUSD: 50, carrier: 'FedEx', status: 'Assigned', createdAt: new Date('2024-03-26') },
  { id: 'SH-2024-8835', sku: 'RUG-WOOL-160', quantity: 1, origin: 'Zaragoza', destination: { city: 'Valencia', country: 'Spain', postalCode: '46002', distanceKm: 310 }, priority: 'Standard', declaredValueUSD: 189, carrier: 'DHL Express', status: 'In transit', createdAt: new Date('2024-03-27') },
  { id: 'SH-2024-8836', sku: 'DRESS-SLK-S', quantity: 1, origin: 'Los Angeles', destination: { city: 'New York', country: 'United States', postalCode: '10001', distanceKm: 4500 }, priority: 'Express', declaredValueUSD: 120, carrier: null, status: 'Pending', createdAt: new Date('2024-03-28') },
];

export const sampleDataset: Dataset = {
  products: sampleProducts,
  carriers: sampleCarriers,
  shipments: sampleShipments,
};
