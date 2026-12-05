# Getting started: using the app day to day

This is a practical walkthrough, not a feature list — it covers the order you'd actually do things
in: start the app, set up the two of you, set a monthly budget, then a yearly one.

See [BACKUP-AND-VERSIONS.md](./BACKUP-AND-VERSIONS.md) for how to avoid losing data as you go.

## 1. Start the app

```
npm run dev
```

Open **http://localhost:8123** in your browser. (Don't open `index.html` directly — see
[DEVELOPMENT.md](./DEVELOPMENT.md) for why.)

## 2. First-time setup (Settings page)

Do this once before entering real data:

1. **Household card**: set the currency code (e.g. `DKK`), rename "Person 1"/"Person 2" to
   whatever you want (e.g. `X1`/`X2`), and set each person's share % (defaults to 50/50 — edit if
   your split isn't even).
2. **Categories card**: review/edit the built-in categories (Housing, Groceries, Salary, Savings,
   etc.) or add your own with the **Add** button. For each category set:
   - **Kind**: Expense, Savings, or Income.
   - **Monthly budget**: this is your default target for that category *every month* — setting it
     here is what drives both the Monthly Budget page and the Annual Budget page automatically
     (more on this below), so it's worth getting roughly right from the start.
3. Optional: click **Load demo data** on the Dashboard first if you want to see a populated example
   before entering your own numbers, then **Remove demo data** once you're ready for real entries
   (demo records are tagged and removed without touching anything else).

## 3. Entering money in and out (Transactions page)

This is where day-to-day entries go — income, expenses, savings contributions, and transfers.

For each transaction you set:
- **Type**: Expense, Income, Savings, or Transfer.
- **Category**, **date**, **amount**.
- **Paid by / recipient**: which of the two people actually paid (or received, for income).
- **Responsibility** (expenses only — who owes the money, which can differ from who paid it):
  - *Equal*: split using each person's default share % (from Settings).
  - *Custom percentages* or *Fixed amounts*: one-off split just for this transaction.
  - *Individual*: the whole amount belongs to one person only (e.g. a personal purchase, not
    shared).
- **Status**: planned / unpaid / paid / overdue.

Recurring charges (rent, subscriptions, annual insurance, etc.) don't need to be re-entered every
month — set them up once on the **Recurring Bills** page instead, with a frequency and price
history; they then show up on the **Payment Calendar** to be marked paid as they come due.

## 4. Setting your monthly budget

Go to the **Monthly Budget** page. It already reflects whatever you set in Settings → Categories
(the "Monthly budget" field is the default used every month), so if you did step 2 there's nothing
extra required — you'll immediately see planned vs. actual for the current month.

To adjust things:

- **Change just one month**, without touching the long-term default: click the pencil/**Edit**
  button next to a category, and set an amount under "Budget for `<month>`" — e.g. a higher grocery
  budget for a month with guests. This only affects that one month.
- **Change the ongoing default**: in the same edit dialog, update "Default monthly target" instead
  — this changes the category's baseline for all months that don't have their own override (and
  updates Settings → Categories too, since it's the same field).
- **Rollover rule**, also set per category in that same dialog:
  - *Reset each month* — unused budget doesn't carry over (default).
  - *Carry unused budget forward* — leftover budget adds to next month's planned amount.
  - *Carry unused and reduce after overspending* — leftover carries forward, and overspending
    reduces next month's planned amount too.
- **Copy a whole month's budget**: use **Copy previous month** or **Copy another month** at the top
  of the page if you want to replicate one month's overrides onto another, instead of setting
  categories one by one.
- Use the **month picker** at the top to look at a different month at any time.

## 5. Setting your annual budget

Go to the **Annual Budget** page. Important: **you don't set the annual budget separately** — it's
automatically the sum of that category's base budget across all 12 months of the selected year
(using the same default/override values from the Monthly Budget page). So:

- If every month uses the same default (no per-month overrides), the annual planned amount is
  simply `12 × monthly budget` for each category — nothing further to do once Settings/Monthly
  Budget are set.
- If some months have per-month overrides (step 4), those feed into the annual total for the
  months they apply to — e.g. a higher December budget for holidays will show up in that month's
  row and in the annual total, without inflating every other month.
- Use the **year arrows** at the top to move between years, and compare the current year against
  the previous one in the "Compared with `<year-1>`" panel.
- The "Month by month" table and "Annual category budget vs actual" table let you see where the
  year is trending versus plan without re-entering anything.

## 6. Everything else

Once the above is set up, the rest follows the same pattern — set a target once, then let actual
transactions reconcile against it:

- **Savings / Sinking funds**: goals with a target amount and monthly target; log contributions as
  they happen.
- **Settlements**: record a payment between the two of you when balances need evening out (shown
  on the Dashboard as "Owes"/"Is owed").
- **Debts**: track balance, rate, and monthly payment for loans.
- **Forecasts**: a 12-month projection based on your current budgets and recurring bills.
- **Reports**: summaries across any period.

## 7. Don't forget

Save a version (Settings → Versions) once your initial setup feels right, and get into the habit
of a JSON backup export every so often — see
[BACKUP-AND-VERSIONS.md](./BACKUP-AND-VERSIONS.md).
