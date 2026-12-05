import type { Product, Shipment } from '../types/models.ts';


// Performs linear search to find a product by SKU, case-insensitive comparison
export function findProductBySKU(products: Product[], sku: string): Product | null {

    const targetSku = sku.toLowerCase();

    for(let i = 0; i < products.length; i++){
        if(products[i].sku.toLowerCase() === targetSku){
            return products[i];
        }
    }

    return null;
}

// Performs linear search to find a shipment by ID
export function findShipmentById(shipments: Shipment[], id: string): Shipment | null {

    for(let i = 0; i < shipments.length; i++){
        if(shipments[i].id === id){
            return shipments[i];
        }
    }

    return null;
}

// Performs binary search to find the index of a product with the target weight
export function binarySearchProductByWeight(sortedProducts: Product[], targetWeight: number): number {
    if(targetWeight <= 0){
        return -1;
    }

    let min = 0;
    let max = sortedProducts.length -1;

    while(min <= max){
        const mid = Math.floor((min + max) / 2);
        if (sortedProducts[mid].weightKg === targetWeight){
            return mid;
        }else if (sortedProducts[mid].weightKg < targetWeight){
            min = mid + 1;
        }else{
            max = mid - 1;
        }

    }
    return -1;
}