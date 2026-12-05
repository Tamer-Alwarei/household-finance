# Household Finance Manager

A learning project: a local-first household budget app built with **TypeScript + vanilla JS (ES modules) + Bootstrap 5**, with no frontend framework and no backend.

Source of truth for the requirements: `../Household_Finance_Manager_Master_Prompt.docx`.

## Goals (summary of the spec)

- One **combined** household budget for two people (default 50/50 sharing, editable). Default currency DKK, configurable.
- Data stored as versioned JSON in LocalStorage, behind a storage adapter so it can move to IndexedDB later.
- Works offline: Bootstrap is vendored into `vendor/`, no CDNs.
- Financial rules: payer is not the same as responsible person, each record is counted once, settlements and transfers are not income or expenses, forecasts are not actuals.
- Full feature list: transactions, recurring bills, payment calendar, monthly and annual budgets, savings, sinking funds, settlements, debts, forecasts, reports, backup/restore.

## Build phases

| Phase | Scope | Status |
|-------|-------|--------|
| 1 | Structure, Bootstrap shell, JSON model, LocalStorage, settings, people, categories | Done |
| 2 | Transactions, income, sharing, settlements | Done (income is a transaction type) |
| 3 | Recurring bills, payment calendar | Done (price history, mark paid, no duplicates) |
| 4 | Monthly/annual budgets, rollover | Done (overrides, copy month, reset/carry-unused/carry-both) |
| 5 | Savings goals, sinking funds, debts | Done. Payment accounts not implemented |
| 6 | Charts, comparisons, 12-month forecast | Done (Chart.js, in-memory scenarios) |
| 7 | Reports | Done. Reconciliation and audit log not implemented |
| 8 | Backup/restore, migrations, tests | Done (JSON export/import with validation, pre-restore copy, in-app version history, 59 tests) |

### Known limitations

Payment accounts, reconciliation/monthly closing, audit log, separate Income and Categories pages (categories live in Settings), browser notifications, saved views and multi-column sorting.

See [docs/GETTING-STARTED.md](./docs/GETTING-STARTED.md) for a walkthrough of using the app, [docs/](./docs) for everything else (backup/versioning guidance, dev workflow, and the planned self-hosting roadmap).
## Responsive design (Bootstrap breakpoints)

| Breakpoint | Width | Behaviour |
|------------|-------|-----------|
| default | <576px | Burger menu opens the sidebar as an offcanvas drawer; stat cards one per row |
| `sm` | ≥576px | Stat cards two per row |
| `md` | ≥768px | Category column shown in tables; larger stat numbers |
| `lg` | ≥992px | Sidebar fixed beside content; four stat cards per row; "Paid by" column shown |
| `xl` | ≥1200px | Budget vs actual and Who-paid-what side by side |

## Structure

```
index.html            App shell (top bar, sidebar, #app container)
src/                  TypeScript source (compiled to assets/js)
  app.ts              Hash router (13 routes) and bootstrapping
  models/types.ts     Data types
  data/               storage, dataManager, versionManager, defaults/demo data, migration/import validation
  services/           calculation, budget, recurring, settlement, savings, forecast,
                      report, alert, validation (pure, UI independent, tested)
  components/         navigation, modal, confirmationDialog, formModal, charts, ui
  pages/              dashboard, transactions, recurringBills, paymentCalendar, monthlyBudget,
                      annualBudget, savings (+sinking funds), settlements, debts, forecasts,
                      reports, settings
  utils/              format, dateUtils, idGenerator
tests/                node:test logic tests plus jsdom page smoke tests
assets/css/main.css   Custom styles on top of Bootstrap
assets/js/            Compiled output (generated, gitignored)
vendor/               Bootstrap, icons, Chart.js copied from node_modules (generated, gitignored)
scripts/vendor.mjs    Copies vendor files
docs/                 Backup/versioning guidance and the self-hosting roadmap
```
## Run

```
npm install
npm run vendor     # copy Bootstrap into vendor/ (once)
npm run dev        # compiles on save and serves http://localhost:8123 - use this while editing
```

Just running the app without editing code:

```
npm run build      # compile TypeScript (or `npm run watch`)
npm start          # http://localhost:8123
npm test           # build, then run all tests
```

Do not open `index.html` via `file://`. ES modules need a server.

`assets/js/` and `vendor/` are build output (gitignored); run `npm run vendor && npm run build` after a fresh clone. See [docs/DEVELOPMENT.md](./docs/DEVELOPMENT.md) for details.

## Notes

- LocalStorage is per browser profile; clearing browser data deletes it. Use JSON backup (Settings) to move data between machines, and see [docs/BACKUP-AND-VERSIONS.md](./docs/BACKUP-AND-VERSIONS.md) for the recommended backup habit and the in-app version history feature (Settings → Versions).
- Demo records have ids starting with `demo-` and can be removed from the Dashboard without touching real data.
