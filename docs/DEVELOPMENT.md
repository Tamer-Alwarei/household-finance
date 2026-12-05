# Development workflow

## Prerequisites

```
npm install
npm run vendor     # copies Bootstrap/Bootstrap Icons/Chart.js into vendor/ (once, or after upgrading them)
```

## Day-to-day editing

```
npm run dev
```

Runs the TypeScript compiler in watch mode and the static server together. Edit any file under
`src/`, save, and refresh the browser at `http://localhost:8123` — no manual rebuild needed.
`Ctrl+C` stops both processes.

## Just running the app (no editing)

```
npm run build
npm start
```

or simply `npm start` if `assets/js/` is already up to date with your last build.

**Do not open `index.html` via `file://`.** The app uses ES modules (`<script type="module">`),
which browsers refuse to load from the local filesystem for security reasons. Always load it
through a server (`npm start` / `npm run dev`), even for quick checks.

## Tests

```
npm test
```

Builds, then runs everything under `tests/*.js` with Node's built-in test runner (`node:test`).
Covers pure service logic plus jsdom smoke tests that render each page with demo data.

## Build output is generated, not source

`assets/js/` (compiled TypeScript) and `vendor/` (copied library files) are build artifacts,
listed in `.gitignore`, and are not committed. If you pull a fresh clone of this repo, run
`npm run vendor && npm run build` before anything will load in the browser. Never hand-edit files
inside either folder — they get overwritten on the next build/vendor run.

## Project structure

```
index.html            App shell (top bar, sidebar, #app container)
src/                   TypeScript source (compiled to assets/js)
  app.ts               Hash router (13 routes) and bootstrapping
  models/types.ts      Data types
  data/                storage, dataManager, versionManager, defaults/demo data, migration/import validation
  services/             calculation, budget, recurring, settlement, savings, forecast,
                        report, alert, validation (pure, UI independent, tested)
  components/          navigation, modal, confirmationDialog, formModal, charts, ui
  pages/               dashboard, transactions, recurringBills, paymentCalendar, monthlyBudget,
                        annualBudget, savings (+sinking funds), settlements, debts, forecasts,
                        reports, settings
  utils/               format, dateUtils, idGenerator
tests/                 node:test logic tests plus jsdom page smoke tests
assets/css/main.css    Custom styles on top of Bootstrap
assets/js/             Compiled output (generated, gitignored)
vendor/                Bootstrap, icons, Chart.js copied from node_modules (generated, gitignored)
scripts/vendor.mjs     Copies vendor files
docs/                  Additional documentation (this folder)
```
