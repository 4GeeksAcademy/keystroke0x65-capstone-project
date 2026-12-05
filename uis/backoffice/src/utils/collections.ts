import type { Carrier, Product, ProductCategory, WarehouseLocation } from "../types/models.ts";

export type SortOrder = "asc" | "desc";

// Product fields that can be used as sort keys
export type ProductSortField = "sku" | "name" | "category" | "warehouse" | "stockQuantity" | "minStockThreshold" | "weightKg" | "unitCostUSD";

export interface ProductSortCriterion {
    field: ProductSortField;
    order: SortOrder;
}

// Returns products in the specified warehouse
export function filterProductsByWarehouse(products: Product[], warehouse: WarehouseLocation): Product[] {
    return products.filter((product) => product.warehouse === warehouse);
}

// Returns products in the specified category
export function filterProductsByCategory(products: Product[], category: ProductCategory): Product[] {
    return products.filter((product) => product.category === category);
}

// Returns products whose unit cost is between minUSD and maxUSD, both included.
// Use 0 or Infinity for an open-ended range; a minimum above the maximum matches nothing.
export function filterProductsByPriceRange(products: Product[], minUSD: number, maxUSD: number): Product[] {
    return products.filter((product) => product.unitCostUSD >= minUSD && product.unitCostUSD <= maxUSD);
}

// Returns products where stockQuantity <= minStockThreshold
export function filterLowStockProducts(products: Product[]): Product[] {
    return products.filter((product) => product.stockQuantity <= product.minStockThreshold);
}

// Returns products sorted by stock quantity && doesn't mutate the original array
export function sortProductsByStock(products: Product[], order: SortOrder): Product[] {
    const direction = order === "asc" ? 1 : -1;
    return [...products].sort((a, b) => (a.stockQuantity - b.stockQuantity) * direction);
}

// Returns carriers sorted by on-time rate && doesn't mutate the original array
export function sortCarriersByReliability(carriers: Carrier[], order: SortOrder): Carrier[] {
    const direction = order === "asc" ? 1 : -1;
    return [...carriers].sort((a, b) => (a.onTimeRate - b.onTimeRate) * direction);
}

// Compares two products on one field: numbers numerically, text alphabetically
function compareProductsByField(a: Product, b: Product, field: ProductSortField): number {
    const first = a[field];
    const second = b[field];
    if (typeof first === "number" && typeof second === "number") {
        return first - second;
    }
    return String(first).localeCompare(String(second));
}

// Returns products sorted by several fields in priority order: later criteria only break ties
// left by earlier ones. Doesn't mutate the original array.
export function sortProductsByFields(products: Product[], criteria: ProductSortCriterion[]): Product[] {
    return [...products].sort((a, b) =>
        criteria.reduce((result, { field, order }) =>
            result !== 0 ? result : compareProductsByField(a, b, field) * (order === "asc" ? 1 : -1), 0));
}
