# TrackFlow Backoffice: Backend Report for UI/CLI Build

Purpose: what the existing TypeScript logic layer does, so a React + Vite + TS + Tailwind GUI and a CLI can be designed on top of it.
Spec source: [`../BRIEFING.md`](../BRIEFING.md). Stakeholder: Ana Whitfield, Head of Warehouse Operations.

## 1. Code layout

```
uis/backoffice/src/
├── types/models.ts          entities and union types
├── utils/collections.ts     filter and sort
├── utils/search.ts          linear and binary search
├── utils/transformations.ts shipping cost, carrier scoring, reports
├── utils/validations.ts     business-rule validation
├── data/sample-data.ts      16 products, 7 carriers, 16 shipments
├── commands/                command text → result (shared by page, CLI, sync hub)
├── cli/                     terminal UI
├── sync/                    local sync hub (HTTP + Server-Sent Events)
└── index.ts                 console demo with sample data
```

- Every function in `utils/` is pure, takes plain arrays and objects, and never mutates its input. `utils/` has no I/O.
- `commands/` wraps the utils as text commands. `sync/` exposes them over HTTP to the page and the CLI (see the backoffice README, "How the sync works").
- Typecheck: `npm run typecheck`. Tests: `npm test`.

## 2. Entities

| Entity | Key fields | Enums |
|---|---|---|
| **Product** | `sku`, `name`, `category`, `weightKg`, `dimensions{lengthCm,widthCm,heightCm}`, `warehouse`, `stockQuantity`, `minStockThreshold`, `unitCostUSD`, `isFragile`, `status` | category: Fashion, Electronics, Cosmetics, Home, Other · warehouse: Los Angeles, Zaragoza · status: Active, Low stock, Out of stock, Discontinued |
| **Shipment** | `id`, `sku`, `quantity`, `origin`, `destination{city,country,postalCode,distanceKm}`, `priority`, `declaredValueUSD`, `carrier` (string or null), `status`, `createdAt` (Date) | country: United States, Spain · priority: Standard, Express, Same-day · status: Pending, Assigned, In transit, Delivered, Failed |
| **Carrier** | `id`, `name`, `operatesIn[]`, `baseRateUSD`, `ratePerKgUSD`, `ratePerKmUSD`, `avgDeliveryDays`, `onTimeRate` (0–100), `maxWeightKg`, `handlesFragile`, `acceptsPriority[]` | (uses Country and Priority) |
| **InventoryMovement** | `id`, `sku`, `warehouse`, `type`, `quantity`, `reason`, `timestamp` | type: Inbound, Outbound, Transfer, Adjustment · **defined but not used by any function** |

Sample data (16 products, 7 carriers, 16 shipments) is in `src/data/sample-data.ts`. The first records are the `BRIEFING.md` samples.

## 3. Operations (one function per UI action or CLI command)

### Inventory: `collections.ts`
| Function | Input | Output | Empty input returns |
|---|---|---|---|
| `filterProductsByWarehouse` | products, warehouse | Product[] | `[]` |
| `filterProductsByCategory` | products, category | Product[] | `[]` |
| `filterLowStockProducts` | products | Product[] where `stockQuantity <= minStockThreshold` | `[]` |
| `filterProductsByPriceRange` | products, minUSD, maxUSD | Product[] where `minUSD <= unitCostUSD <= maxUSD` (use 0 / Infinity for open ends; min > max gives `[]`) | `[]` |
| `sortProductsByStock` | products, `"asc"`/`"desc"` | new sorted array | `[]` |
| `sortCarriersByReliability` | carriers, `"asc"`/`"desc"` | new array sorted by `onTimeRate` | `[]` |
| `sortProductsByFields` | products, `[{field, order}, ...]` | new array sorted by the first field; later fields break ties | `[]` |

Filters can be chained: warehouse → category → low stock → price range → sort. Sortable fields: `sku`, `name`, `category`, `warehouse`, `stockQuantity`, `minStockThreshold`, `weightKg`, `unitCostUSD`.

### Search: `search.ts`
| Function | Input | Output |
|---|---|---|
| `findProductBySKU` | products, sku | Product or `null`. Case-insensitive |
| `findShipmentById` | shipments, id | Shipment or `null`. Case-sensitive |
| `binarySearchProductByWeight` | products **already sorted by weightKg ascending**, weight | index or `-1`. Returns `-1` if weight ≤ 0 |

The caller must sort the products before calling the binary search.

### Carrier selection: `transformations.ts`
| Function | Input | Output |
|---|---|---|
| `calculateShippingCost` | shipment, product, carrier | USD, rounded to 2 decimals |
| `scoreCarrierForShipment` | carrier, shipment, product | score 0–100, rounded to 2 decimals |
| `selectBestCarrier` | carriers, shipment, product | `{carrier, score, cost}` or `null` |

- **Cost** = `(baseRate + weightKg·ratePerKg·quantity + distanceKm·ratePerKm) × surcharge`. Surcharge: Standard ×1, Express ×1.3, Same-day ×1.6.
- **Score:**
  - +20 if the carrier operates in the destination country
  - +20 if `weightKg·quantity ≤ maxWeightKg`
  - +15 if it accepts the shipment's priority
  - +15 if the product isn't fragile, or the carrier handles fragile items
  - plus `onTimeRate × 0.3`
- **Best carrier:** drop carriers scoring < 50, then pick the lowest cost.
- These three throw an `Error` if the product, shipment or any carrier is invalid (message: `"<Entity> invalid: <errors>"`).

The UI should show a breakdown table for every carrier (score, cost, pass/fail) and highlight the winner.

### Reports: `transformations.ts`
| Function | Output | Empty input returns |
|---|---|---|
| `countProductsByCategory` | `{Fashion, Electronics, Cosmetics, Home, Other}` counts | all zeros |
| `calculateTotalInventoryValue` | Σ `stockQuantity·unitCostUSD`, rounded to 2 decimals | `0` |
| `calculateAverageShipmentDistance` | mean `distanceKm`, rounded to 2 decimals | `0` |
| `findShortestShipment` / `findLongestShipment` | the Shipment with the min / max `distanceKm` (first one on a tie) | `null` |
| `groupShipmentsByStatus` | `{Pending, Assigned, In transit, Delivered, Failed}` → Shipment[] | empty groups |
| `findTopCarriers(shipments, topN)` | `[{carrier, count}]` by usage, highest first; ignores `null` carrier | `[]`. **Throws if `topN < 1`** |

Good fits: KPI tiles (value, average distance), a category bar chart, a status kanban or list, a top-carriers list.

### Validation: `validations.ts`
| Function | Output |
|---|---|
| `validateProduct` / `validateShipment` / `validateCarrier` | `{ valid: boolean, errors: string[] }`. Never throws; a `null` record returns invalid |
| `checkProduct` / `checkShipment` / `checkCarrier` | `void`. Throws on invalid (used internally) |

Rules and the exact error strings to display:

- **Product**
  - `sku must not be empty`
  - `weightKg must be > 0 and <= 100`
  - `lengthCm` / `widthCm` / `heightCm must be > 0 and <= 200`
  - `dimensions are required`
  - `stockQuantity must be >= 0`
  - `minStockThreshold must be >= 0`
  - `unitCostUSD must be > 0`
- **Shipment**
  - `quantity must be > 0`
  - `declaredValueUSD must be > 0`
  - `distanceKm must be >= 0`
  - `destination is required`
  - `createdAt must be a valid date`
  - `createdAt must not be in the future` (`validateShipment(shipment, now?)` takes an optional `now` for repeatable checks)
- **Carrier**
  - `baseRateUSD` / `ratePerKgUSD` / `ratePerKmUSD must be >= 0`
  - `avgDeliveryDays must be > 0`
  - `onTimeRate must be between 0 and 100`
  - `maxWeightKg must be > 0`
  - `operatesIn must contain at least 1 country`
- **Any entity:** a `null` record gives `<entity> is required`.

`NaN` and `Infinity` count as invalid. Forms should show these strings next to the field they name.

## 4. Screens and CLI commands (implemented)

| Screen | GUI controls | CLI command |
|---|---|---|
| Inventory | warehouse/category selects, min/max price inputs, low-stock toggle, sort asc/desc or by several fields, product table | `inventory --warehouse Zaragoza --category Electronics --low-stock --sort desc` · `inventory --sort-by warehouse,stockQuantity:desc` |
| Search | SKU input, shipment ID input, weight input | `search sku SHOE-BLK-42` · `search shipment SH-2024-8821` · `search weight 0.8` |
| Carrier selection | pick shipment (and optionally a product), comparison table, winner card | `compare SH-2024-8821 [--product SKU]` · `carriers --sort desc` |
| Reports | KPI tiles, category chart, status groups, top-N carriers | `report categories` · `report value` · `report distance` (shortest, average, longest) · `report status` · `report top --n 3` |
| Validate | entity type select, record select or JSON paste, error list | `validate product SHOE-BLK-42` · `validate carrier --json '{...}'` |
| Activity | feed of every action, labelled Page or CLI | `history` (interactive CLI) |

- The page, the CLI and the sync hub all run the same `src/commands/run.ts`, so a new UI only has to send command text and render the result.
- **API the React app should use** (served by `npm start`):
  - `GET /api/state` returns `{products, carriers, shipments, history}`.
  - `POST /api/run` with body `{input, source: "web", clientId}` runs a command.
  - `GET /api/events` is an SSE stream of `{id, source, clientId, at, result}`.
- **Result shape:** `{ok, command, input, panel, title, data}` on success, or `{ok: false, …, error, errorType: "usage" | "runtime"}` on failure. `panel` names the screen that should show it: inventory, search, reports, carriers or validation.
- **CLI exit codes:** `0` success, `1` the command failed (`runtime`), `2` invalid command or arguments (`usage`).

## 5. Matching the existing frontend (`uis/website`)

- **Stack to mirror:** React 19, Vite, Tailwind v4 (`@tailwindcss/vite`, `@theme inline`), TypeScript. Scripts: `dev`, `build`, `typecheck` (`tsc -b`).
- **Tokens:** `uis/website/src/styles/index.css`
  - Yellow `#FFFF46` (background)
  - Red `#C8102E` (buttons, white text)
  - Ink `#2B1D0E` (text)
  - Cream `#FFF8E7` (labels, paper)
  - Kraft `#C9965F`
  - Exposed as `brand-yellow`, `brand-red`, `brand-ink`, `brand-cream`
- **Type and shape:** Archivo Variable (sans) and IBM Plex Mono (data and IDs). Radius 14px for controls, 28px for panels. Glass panels via the `--glass-*` tokens.
- **Reusable patterns:** `Header`, `Footer`, form field and error styling from the application form (`uis/website/styles.css`: `.field`, `.label`, `.eyebrow`). Service colours `--svc-*` can double as status or priority badge colours.
- Where to put shared components (copy into `uis/backoffice`, or share via `packages/shared/`) is the developer's call. `packages/shared/` is a protected path, so changing it needs explicit approval first.

## 6. Known gaps and open questions

- **Carrier rule question for the mentor:** with the briefing formula, UPS wins the Madrid sample shipment (score 76.4, $30.89) even though it doesn't operate in Spain.
- **Error handling:**
  - `selectBestCarrier` throws if any one carrier is invalid, instead of skipping it.
  - `findTopCarriers` throws if `topN < 1`.
- **`InventoryMovement` has no functions.**
- **Tests:** 243 `node:test` tests in `uis/backoffice/tests/`. Run them with `npm test`.
- **Placement rule conflict:** `.agents/rules/placing-product-code.md` says the backoffice "shares no marketing styling" with the website, which conflicts with section 5. The project owner needs to decide which wins before the React build.
