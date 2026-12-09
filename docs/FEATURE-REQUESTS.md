# Feature requests (not yet implemented)

A running list of ideas/requests raised in conversation that are **deliberately not implemented
yet**. Nothing here should be built until it's explicitly picked up for a specific version — this
file is just so nothing gets lost in between.

## Open requests

### 1. "Every 2 months" (bimonthly) frequency for Recurring Bills

- **Raised**: discussing how to track a fuel ("benzin") bill that's usually monthly but sometimes
  comes twice in a 3-month window, after already covering an irregular ~5x/year bridge-toll bill.
- **Current state**: [Frequency](./../src/models/types.ts) only supports `weekly | biweekly |
  monthly | quarterly | semiannual | annual` — there is no every-2-months step. Confirmed in
  [recurringService.ts](./../src/services/recurringService.ts) (`FREQUENCIES` list and
  `monthStep` map).
- **Why deferred**: Recurring Bills only drive the Payment Calendar and Forecasts, not the actual
  Monthly/Annual Budget numbers (those come from the category's Monthly budget field) — so
  approximating with the existing **Monthly** frequency plus occasional standalone Transactions
  works fine without any code change. Low urgency; real data is already entered in the app, so no
  schema/code changes should happen outside a planned version bump.
- **If/when implemented**: add `'bimonthly'` to the `Frequency` union in
  [types.ts](./../src/models/types.ts), add `{ value: 'bimonthly', label: 'Every two months',
  perYear: 6 }` to `FREQUENCIES` and `bimonthly: 2` to `monthStep` in
  [recurringService.ts](./../src/services/recurringService.ts), and add the option to the
  Recurring Bills form in [recurringBills.ts](./../src/pages/recurringBills.ts). Add a case to
  [recurringTests.js](./../tests/recurringTests.js) alongside the other frequency cases.

### 5. Multiple categories per Recurring Bill, with a "main" category

- **Raised**: wanting to assign two or more categories to one recurring bill (e.g. a bill that's
  part Housing, part Insurance), with one marked as the main category.
- **Current state**: both `RecurringBill` and `Transaction` in
  [types.ts](./../src/models/types.ts) have a single `categoryId: string` field — there's no
  multi-category or tagging concept anywhere in the data model today.
- **Why deferred**: this is a genuine data-model change (not a display tweak like the other
  items), since every place that reads `categoryId` — budget totals in
  [monthlyBudget.ts](./../src/pages/monthlyBudget.ts)/[annualBudget.ts](./../src/pages/annualBudget.ts),
  the new category filter/dot in [recurringBills.ts](./../src/pages/recurringBills.ts), category
  filtering in [transactions.ts](./../src/pages/transactions.ts), Reports, Forecasts — assumes
  exactly one category per bill/transaction. Needs careful design (e.g. does a secondary category
  count toward that category's budget too, or is it just a label?) before touching the schema.
- **Current workaround (no code change)**: use whichever category matters most for budgeting as
  the single category (effectively the "main" one); if the split is large/predictable, create
  separate Recurring Bills per category instead, each with its own share of the amount.
- **If/when implemented**: likely add `categoryId: string` (kept as the main/primary category, so
  existing budget math keeps working unchanged) plus an optional `extraCategoryIds?: string[]` for
  secondary/tag-only categories that don't count toward any budget total — avoids a breaking
  change to every page that currently reads `categoryId`. Surface as a multi-select in the
  Recurring Bills form ([recurringBills.ts](./../src/pages/recurringBills.ts)), with the main
  category kept as a required single-select and the extras as an optional add-on list.

### 6. "Privacy mode" — quick toggle to hide sensitive numbers on screen

- **Raised**: wanting a way to hide certain numbers (so someone glancing at the screen can't see
  them), without hiding bills/budget figures.
- **Scope confirmed with user**:
  - **Hidden when on**: Income transaction amounts, Account balances & contributions, Dashboard
    summary totals (net worth / overall totals).
  - **Stays visible**: everything else — Recurring Bills, Monthly/Annual Budget plan vs. actual,
    expense Transactions, Settlements, Savings goals, Debts.
  - **Mask style**: replace the number with dots/asterisks (e.g. `••••••`) rather than blurring —
    keeps layout stable, fully unreadable at a glance.
  - **Control**: a quick-access toggle (e.g. an eye icon in the header, so it can be flipped
    on/off in one click) plus a persisted default in Settings (so it can be left "always on").
- **Current state**: `AppData.settings` ([types.ts](./../src/models/types.ts)) has no
  visibility/privacy field today; nothing is masked anywhere.
- **Why deferred**: cross-cutting — touches the header/nav, Dashboard, Accounts, and Transactions
  (income rows) at minimum, plus a new persisted setting and a shared "masked amount" UI helper.
  Bigger than a single-page tweak, so holding for a planned version per the usual workflow.
- **If/when implemented**: add `settings.privacyMode?: boolean` (persisted default) plus simple
  in-memory session override for the quick toggle; add a `maskAmount()`/`privacyAmount()` helper
  (likely in [ui.ts](./../src/components/ui.ts), parallel to `personColor`/`categoryColor`) that
  renders `••••••` instead of a formatted amount when privacy mode is on; apply it to account
  balances/contributions (accounts page), income-kind transaction amounts
  ([transactions.ts](./../src/pages/transactions.ts)), and Dashboard summary totals; add the
  header eye-icon toggle (likely in [app.ts](./../src/app.ts) nav) and a matching switch in
  [settings.ts](./../src/pages/settings.ts) for the persisted default.

### 8. Link Sinking Funds to Recurring Bills (auto-linked progress + real transfers)

- **Raised**: wanting the "Recurring bills due" panel to have an Actual vs. Monthly-amount view
  (done, see #7 below), plus a way to see a multi-month bill's saved-up amount shrink as monthly
  contributions are made, backed by a real transaction (not just an in-app tracked number).
- **Design answers from user**: contributions should be logged **manually each month** (not
  auto-created), and should be a **real transaction** (e.g. a transfer into a savings account),
  not just a memo/counter.
- **No-code-change workaround today**: the existing [Sinking Funds](./../src/pages/savings.ts)
  page already covers most of this —
  1. Add a Sinking Fund named after the bill, with **Target** = the bill's next due amount and
     **Expected expense date** = the bill's next due date (from Recurring Bills / Payment
     Calendar).
  2. Each month, use **Contribute / withdraw** to log that month's set-aside (the Recurring Bills
     "Suggested monthly set-aside" card, or `requiredMonthly()` in
     [savingsService.ts](./../src/services/savingsService.ts), already tells you the amount).
  3. The fund's card shows balance vs. target with a progress bar and **remaining to save**,
     which shrinks automatically as contributions are logged — exactly the "big one getting
     smaller" behaviour.
  4. When the bill actually comes due: mark the Recurring Bill paid as usual (creates the real
     expense transaction), then withdraw the fund's balance back to 0 (or just push the fund's
     expected date out to the next cycle and keep contributing).
  - **Caveat**: Sinking Fund contributions are their own earmarked ledger (see the note at the
    bottom of the Sinking Funds page) — they are **not** linked to a real account-to-account
    Transaction today, so this doesn't fully satisfy "real transaction" unless you additionally log
    a manual transfer Transaction into a savings account each month (separately, not auto-synced).
- **Why deferred**: a real data-model link (e.g. `RecurringBill.sinkingFundId`, auto-creating the
  next cycle's fund when one is paid off, and having a contribution optionally create a matching
  real Transaction/account transfer) touches `RecurringBill`, `SinkingFund`, `Transaction`, and the
  Recurring Bills / Transactions / Savings pages — a cross-cutting schema change, not a display
  tweak, so holding for a planned version per the usual workflow.

## Implemented

### 7. Transactions "Recurring bills due" panel: Actual vs. Monthly-amount tabs — done

- Added two tabs above the due-bills list: **Actual** (the existing behaviour — real due
  occurrences, selectable and markable as paid) and **Monthly amount** (every active bill's evenly
  spread monthly cost via the existing `monthlyEquivalent()` in
  [recurringService.ts](./../src/services/recurringService.ts), read-only, with a total).
  Pure display addition, no new data and no change to `markPaid()`/transaction creation. In
  [transactions.ts](./../src/pages/transactions.ts). Verified via `npm test` (67/67) and a live
  browser check.


### 2. Recurring Bills page: filtering, per-category colors, column show/hide, more overview — done

- Filter bar added above the table: search by name, category, frequency, active/inactive, paid-by.
- Category color: a deterministic color dot is shown next to the category name under each bill's
  title, via the new `categoryColor()`/`categoryBadge()` helpers in
  [ui.ts](./../src/components/ui.ts) (same hashing approach already used for per-person avatar
  colors — no new field needed on `Category`, so no data-shape change at all).
  Not done: due-date-range and amount-range filters, and a left-border row accent — left out to
  keep the filter bar usable; can be added later if wanted.
- Column show/hide: a "Columns" dropdown (checkboxes, stays open while toggling) lets you hide/show
  Frequency, Amount, Monthly eq., Annual, Next due, and Each person's share — independent of the
  existing screen-size-based hiding. Choice lives in in-memory page state (same pattern as the
  Transactions page filters), so it resets on page reload rather than persisting via
  `localStorage` — can be added later if that's wanted.
- More overview: stat row now also shows **Overdue** and **Due in 30 days** counts, alongside the
  existing Active bills / Expected annual cost / Monthly equivalent cards.
- All in [recurringBills.ts](./../src/pages/recurringBills.ts). Verified via `npm test` (existing
  suite, 67/67 passing) plus manual smoke checks of filtering, column toggling, and the color dot.

### 3. Transactions table: indicate when a row came from a recurring bill — done

- Added a small repeat icon (`bi-arrow-repeat`) next to the transaction title whenever
  `t.recurringBillId` is set, with a native tooltip naming the bill. In
  [transactions.ts](./../src/pages/transactions.ts).

### 4. Recurring Bills "Each person's share" column: label individual-owner bills — done

- `shareText()` in [recurringBills.ts](./../src/pages/recurringBills.ts) now renders
  `"Individual — <name> only"` as a pill when `sharing.method === 'individual'`, instead of listing
  both people's amounts with one at 0.
