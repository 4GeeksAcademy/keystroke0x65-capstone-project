# Active Context — keystroke0x65-capstone-project

<!-- Freeform, short-lived state. The agent MAY rewrite this file directly (the only exception
     to operations-only writes). Keep it under 80 lines. Durable facts belong in context/ or experience/. -->

## Current focus
Milestone 2 backoffice on branch `feature/domain-models`, to be submitted as one squashed
commit and a PR to `main`. All work lives in `uis/backoffice` (arch-0008).

## Recent changes
- Root `src/` and `index.html` moved into `uis/backoffice`, with its own package.json,
  tsconfig.json, README and `report/backend-report.md`.
- Briefing bugs fixed test-first; utils refactored to `const` and array methods.
- Added `sortProductsByFields`, `filterProductsByPriceRange`, `createdAt` checks and
  `findShortestShipment` / `findLongestShipment` (dec-0003).
- Added `src/commands`, `src/sync` (hub + SSE) and `src/cli` with numbered quick picks;
  page and CLI stay in sync while `npm start` runs (arch-0009).
- `index.html` redesigned as a TrackFlow-coloured internal tool (dec-0004).
- Sample data expanded to 16 products, 7 carriers, 16 shipments; 243 `node:test` tests pass.
- Recorded batch b-20261205-031223-wsmr: arch-0008/0009, stack-0010/0011, conv-0005/0006,
  prog-0009..0013, dec-0003/0004, node-cli-0001, agent-shell-0001.
