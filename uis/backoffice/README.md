# TrackFlow Backoffice

TrackFlow staff use this internal app to manage inventory, look up records, choose carriers, run reports and validate data. It covers Milestone 2 (Programming Fundamentals) from [`BRIEFING.md`](./BRIEFING.md).

There are two ways to use it, and they stay in sync:

- **Web page** (`index.html`): buttons, forms and a command bar.
- **CLI**: an interactive console, or one-off commands.

While `npm start` is running, every command from either side appears in both. The page updates live and the CLI prints what was done on the page.

## Requirements

- Node.js **22.18 or newer**. Node runs the TypeScript files directly, so there's no build step.
- Run `npm install` once. It installs `typescript` and `@types/node`, which are only needed for typechecking.

## Quick start

```bash
cd uis/backoffice
npm install
npm start        # serves the page and the sync API at http://localhost:3000
```

Open http://localhost:3000. Then, in a second terminal:

```bash
cd uis/backoffice
npm run cli      # interactive console, synced with the page
```

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Serves the page and the sync API on port 3000. Change it with `PORT=4000 npm start`. On Codespaces, run `HOST=0.0.0.0 npm start`. |
| `npm run cli` | Interactive CLI: shows the ASCII banner and a short guide once, then a `trackflow>` prompt. Type `1`-`6` to run a quick pick. |
| `npm run cli -- <command>` | Runs one command and exits, e.g. `npm run cli -- report top --n 3`. |
| `npm test` | Runs all tests (`node:test`). |
| `npm run typecheck` | Runs strict TypeScript checks over `src/` and `tests/` (`tsc -p tsconfig.json`). |
| `npm run check` | Typecheck, then tests. |
| `npm run demo` | Runs the original console demo (`src/index.ts`). |

## Commands

The page's command bar and the CLI accept the same commands.

| Command | Example | Uses |
|---|---|---|
| `inventory [--warehouse W] [--category C] [--low-stock] [--min-price USD] [--max-price USD] [--sort asc\|desc \| --sort-by field:order,...]` | `inventory --min-price 50 --max-price 200` | `filterProductsByWarehouse`, `filterProductsByCategory`, `filterLowStockProducts`, `filterProductsByPriceRange`, `sortProductsByStock`, `sortProductsByFields` |
| `carriers [--sort asc\|desc]` | `carriers --sort desc` | `sortCarriersByReliability` |
| `search sku <SKU>` · `search shipment <ID>` · `search weight <kg>` | `search weight 0.8` | `findProductBySKU`, `findShipmentById`, `binarySearchProductByWeight` |
| `compare <shipment ID> [--product SKU]` | `compare SH-2024-8821` | `scoreCarrierForShipment`, `calculateShippingCost`, `selectBestCarrier` |
| `report categories\|value\|distance\|status\|top [--n N]` | `report top --n 3` | `countProductsByCategory`, `calculateTotalInventoryValue`, `calculateAverageShipmentDistance`, `findShortestShipment`, `findLongestShipment`, `groupShipmentsByStatus`, `findTopCarriers` |
| `validate <product\|shipment\|carrier> <ID>` or `--json '<record>'` | `validate carrier --json '{"id":"X","onTimeRate":120}'` | `validateProduct`, `validateShipment`, `validateCarrier` |

These commands work only in the interactive CLI:

- `help [command]` shows all commands, or usage and examples for one.
- `history` lists recent actions from the page and the CLI.
- `clear` clears the screen.
- `exit` quits.

**Quick picks:** the CLI and the page list the same six numbered examples. Type the number in the CLI (or click it on the page) to run it, and watch the result appear in both places.

**Typing:** values with spaces need quotes. Up and Down recall earlier commands, and Tab completes command names.

**CLI options:**

- `--url <url>` sets the sync address. The default is `$TRACKFLOW_SYNC_URL` or `http://127.0.0.1:3000`.
- `--offline` skips syncing.
- `--help` shows usage.

**Exit codes (one-shot mode):** `0` success, `1` the command failed (e.g. unknown shipment), `2` invalid command or arguments.

## How the sync works

```
 page (index.html) ──POST /api/run──►┌────────────┐◄──POST /api/run── CLI
                    ◄──SSE events────│  sync hub  │────SSE events───►
                                     │ npm start  │
                                     └─────┬──────┘
                                   runCommand(input, data)
                                           │
                                 src/commands → src/utils
```

1. Each side sends the command text to the hub (`POST /api/run`).
2. The hub runs it through `src/commands`, stores the result in its history (last 100 actions), and broadcasts it to every connected page and CLI over Server-Sent Events (`GET /api/events`).
3. Each client shows the result in the matching place. The page puts it in the matching panel plus the Activity feed. The CLI prints a table with a `[page]` label.
4. A page that loads or reconnects fetches `GET /api/state` (data plus history), so it shows the same results as everyone else.

**When the hub isn't running:**

- **CLI:** runs commands locally and says so.
- **Page:** if served by a plain static server (`npx http-server . -p 3000`), it loads the same TypeScript in the browser and runs commands locally. It is marked "Offline: not synced".

**Security:** the hub listens on `127.0.0.1` only (unless you set `HOST`). It serves only `index.html` and `src/`. It accepts only JSON request bodies of 64 KB or less, and checks their fields before using them.

## Project structure

```
uis/backoffice/
├── BRIEFING.md               Milestone 2 spec (entities, functions, rules)
├── index.html                web page (Tailwind CDN; becomes a React app later)
├── report/backend-report.md  summary of the logic layer for UI designers
├── src/
│   ├── types/models.ts       Product, Shipment, Carrier, InventoryMovement
│   ├── utils/                business logic from the briefing (pure functions)
│   │   ├── collections.ts    filter and sort
│   │   ├── search.ts         linear and binary search
│   │   ├── transformations.ts cost, scoring, reports
│   │   └── validations.ts    business-rule validation
│   ├── data/sample-data.ts   16 products, 7 carriers, 16 shipments
│   ├── commands/             command text → result; shared by page, CLI and hub
│   ├── cli/                  banner, help, terminal formatting, entry point
│   ├── sync/                 sync hub (HTTP + SSE), its client, npm start entry
│   └── index.ts              original console demo
└── tests/                    node:test suites (fixtures.ts holds briefing data)
```

The layers depend in one direction only: `utils` knows nothing about commands, `commands` knows nothing about the CLI or HTTP, and the CLI and the hub are thin adapters.

## Sample data

`src/data/sample-data.ts` extends the briefing samples so that every filter, report and edge case has something to show:

- **Products (16):** the 3 briefing products unchanged, plus 13 more across all five categories. The two warehouses have 8 each, 5 are low on stock (2 of them out of stock), and 1 is discontinued. Every weight is different, so a weight search always has exactly one answer.
- **Carriers (7):** the 3 briefing carriers plus FedEx, MRW and two local couriers. One local courier operates in Los Angeles and the other in Zaragoza.
- **Shipments (16):** the 6 original demo shipments plus 10 more. They cover every status, every priority and both countries.

Every record passes the business validations, and a test enforces that.

## Tests

Run `npm test`. There are 243 tests across 10 files:

| File | Covers |
|---|---|
| `collections`, `search`, `transformations`, `validations` | Every briefing function: happy paths, boundaries, empty arrays, invalid data, and the original `index.ts` demo cases |
| `sample-data` | Integrity of the demo data, and report values over it |
| `tokenize`, `commands` | Command parsing and every command, including error cases |
| `sync` | Hub API, broadcasting, history limit, request validation, file serving restrictions |
| `cli` | One-shot and interactive modes, banner shown once, quick picks, exit codes, live sync with the hub |
| `page` | The page offers the same quick picks as the CLI and keeps the element IDs its script needs |

## Known limitations and open questions

- **Data doesn't change:** all commands are read-only, and the data resets when the hub restarts.
- **Carrier rule question:** if the briefing's scoring is followed literally, UPS wins `compare SH-2024-8821` even though it doesn't operate in Spain. This is waiting on the mentor too.
- **Rounding:** `toFixed` rounds values like 46.215 down to 46.21, because the stored binary number is slightly below .215.
- **Next step:** `index.html` will become a React + Vite + TypeScript + Tailwind app. It can reuse `src/commands` and `/api/*` unchanged.
