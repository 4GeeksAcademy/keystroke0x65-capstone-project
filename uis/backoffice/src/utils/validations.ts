import type { Product, Shipment, Carrier } from '../types/models.ts';

export function checkCarrier(carrier: Carrier): void {
    const validation = validateCarrier(carrier);

    if (!validation.valid) {
        throw new Error( `Carrier invalid: ${validation.errors.join(", ")}` );
    }
}

export function checkShipment(shipment: Shipment): void {
    const validation = validateShipment(shipment);

    if (!validation.valid) {
        throw new Error( `Shipment invalid: ${validation.errors.join(", ")}` );
    }
}

export function checkProduct(product: Product): void {
    const validation = validateProduct(product);

    if (!validation.valid) {
        throw new Error( `Product invalid: ${validation.errors.join(", ")}` );
    }
}

// True only for real numbers: rejects NaN, Infinity and non-number values
function isFiniteNumber(value: unknown): value is number {
    return typeof value === "number" && Number.isFinite(value);
}

// True only for a Date object that holds a real point in time (not "Invalid Date")
function isValidDate(value: unknown): value is Date {
    return value instanceof Date && !Number.isNaN(value.getTime());
}

/*
    - Validates all business rules for a product
    - Returns an object with:
        valid: true if all validations pass, false otherwise
        errors: array of error messages (empty if valid)
*/
export function validateProduct(product: Product): { valid: boolean, errors: string[] } {

    if(!product){
        return { valid: false, errors: ["product is required"] };
    }

    const errors: string[] = [];

    if(typeof product.sku !== "string" || product.sku.trim().length === 0){
        errors.push("sku must not be empty");
    }

    if(!isFiniteNumber(product.weightKg) || product.weightKg <= 0 || product.weightKg > 100){
        errors.push("weightKg must be > 0 and <= 100");
    }

    if(!product.dimensions){
        errors.push("dimensions are required");
    }else{
        const { lengthCm, widthCm, heightCm } = product.dimensions;

        if(!isFiniteNumber(lengthCm) || lengthCm <= 0 || lengthCm > 200){
            errors.push("lengthCm must be > 0 and <= 200");
        }

        if(!isFiniteNumber(widthCm) || widthCm <= 0 || widthCm > 200){
            errors.push("widthCm must be > 0 and <= 200");
        }

        if(!isFiniteNumber(heightCm) || heightCm <= 0 || heightCm > 200){
            errors.push("heightCm must be > 0 and <= 200");
        }
    }

    if(!isFiniteNumber(product.stockQuantity) || product.stockQuantity < 0){
        errors.push("stockQuantity must be >= 0");
    }

    if(!isFiniteNumber(product.minStockThreshold) || product.minStockThreshold < 0){
        errors.push("minStockThreshold must be >= 0");
    }

    if(!isFiniteNumber(product.unitCostUSD) || product.unitCostUSD <= 0){
        errors.push("unitCostUSD must be > 0");
    }

    return { valid: errors.length === 0, errors };
}

/*
    - Validates all business rules for a shipment
    - Returns an object with:
        valid: true if all validations pass, false otherwise
        errors: array of error messages (empty if valid)
    - `now` is the moment createdAt is compared against; pass it in to get repeatable results
*/
export function validateShipment(shipment: Shipment, now: Date = new Date()): { valid: boolean, errors: string[] } {

    if(!shipment){
        return { valid: false, errors: ["shipment is required"] };
    }

    const errors: string[] = [];

    if(!isFiniteNumber(shipment.quantity) || shipment.quantity <= 0){
        errors.push("quantity must be > 0");
    }

    if(!isFiniteNumber(shipment.declaredValueUSD) || shipment.declaredValueUSD <= 0){
        errors.push("declaredValueUSD must be > 0");
    }

    if(!shipment.destination){
        errors.push("destination is required");
    }else if(!isFiniteNumber(shipment.destination.distanceKm) || shipment.destination.distanceKm < 0){
        errors.push("distanceKm must be >= 0");
    }

    if(!isValidDate(shipment.createdAt)){
        errors.push("createdAt must be a valid date");
    }else if(shipment.createdAt.getTime() > now.getTime()){
        errors.push("createdAt must not be in the future");
    }

    return { valid: errors.length === 0, errors };
}

/*
    - Validates all business rules for a carrier
    - Returns an object with:
        valid: true if all validations pass, false otherwise
        errors: array of error messages (empty if valid)
*/
export function validateCarrier(carrier: Carrier): { valid: boolean, errors: string[] } {

    if(!carrier){
        return { valid: false, errors: ["carrier is required"] };
    }

    const errors: string[] = [];

    if(!isFiniteNumber(carrier.baseRateUSD) || carrier.baseRateUSD < 0){
        errors.push("baseRateUSD must be >= 0");
    }

    if(!isFiniteNumber(carrier.ratePerKgUSD) || carrier.ratePerKgUSD < 0){
        errors.push("ratePerKgUSD must be >= 0");
    }

    if(!isFiniteNumber(carrier.ratePerKmUSD) || carrier.ratePerKmUSD < 0){
        errors.push("ratePerKmUSD must be >= 0");
    }

    if(!isFiniteNumber(carrier.avgDeliveryDays) || carrier.avgDeliveryDays <= 0){
        errors.push("avgDeliveryDays must be > 0");
    }

    if(!isFiniteNumber(carrier.onTimeRate) || carrier.onTimeRate < 0 || carrier.onTimeRate > 100){
        errors.push("onTimeRate must be between 0 and 100");
    }

    if(!isFiniteNumber(carrier.maxWeightKg) || carrier.maxWeightKg <= 0){
        errors.push("maxWeightKg must be > 0");
    }

    if(!Array.isArray(carrier.operatesIn) || carrier.operatesIn.length < 1){
        errors.push("operatesIn must contain at least 1 country");
    }

    return { valid: errors.length === 0, errors };
}
