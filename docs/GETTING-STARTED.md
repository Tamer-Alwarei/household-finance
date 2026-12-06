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
- **Account** (optional): which bank account the money moved through — pick this when a bill was
  paid out of a shared account, or (for a Transfer) which account you're moving money into. See
  section 4 below for how this works with shared accounts.
- **Responsibility** (expenses only — who owes the money, which can differ from who paid it):
  - *Equal*: split using each person's default share % (from Settings).
  - *Custom percentages* or *Fixed amounts*: one-off split just for this transaction.
  - *Individual*: the whole amount belongs to one person only (e.g. a personal purchase, not
    shared).
- **Status**: planned / unpaid / paid / overdue.

Recurring charges (rent, subscriptions, annual insurance, etc.) don't need to be re-entered every
month — set them up once on the **Recurring Bills** page instead, with a frequency and price
history; they then show up on the **Payment Calendar** to be marked paid as they come due.

## 4. Shared and private bank accounts (Accounts page)

If you transfer money into one or more shared bank accounts and pay bills out of them, use the
**Accounts** page to track that without messing up the budget split or double-counting anything.

1. **Add an account**: give it a name (e.g. "Household account", "Vacation savings"), pick
   **Shared** (both of you pay into it) or **Private** (belongs to one person), and optionally an
   icon. Add as many as you like — e.g. one shared account for bills, another shared account for a
   vacation fund, plus each person's own private account.
2. **Record what each of you transfers in**: on an account's card, click **Record transfer in**
   whenever one of you moves money into that account. This is tracked as a `Transfer` transaction
   and shown under "Contributions" on the account card, so you can always see how much each person
   has put into it (handy for the vacation-fund case — "how much has each of us saved so far?").
3. **Pay bills from a shared account as usual**: on the **Transactions** page, add the expense like
   any other and just pick the shared account under the new **Account** field. The category's
   **Responsibility** rule (e.g. Equal 50/50) still determines what each of you owes for that bill
   — that part doesn't change based on which account paid it.
4. **No double-counting**: because the bill was paid "by the account" rather than directly out of
   one person's pocket, it is **not** added a second time to that person's "amount paid" total on
   Settlements. What counts as a person's contribution is what they *transferred into* the account,
   not the bills the account happens to pay — so if you transfer unevenly (e.g. one of you puts in
   more than 50%), that shows up correctly as a settlement balance.
5. **Account overview**: each account card shows its current balance (transferred/received in,
   minus paid out), total transferred in, total paid out, and — for shared accounts — a
   contributions breakdown per person. Archive an account you're no longer using (keeps its history
   but hides it from new-transaction pickers) or delete one that has no transactions linked to it.

## 5. Setting your monthly budget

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

## 6. Setting your annual budget

Go to the **Annual Budget** page. Important: **you don't set the annual budget separately** — it's
automatically the sum of that category's base budget across all 12 months of the selected year
(using the same default/override values from the Monthly Budget page). So:

- If every month uses the same default (no per-month overrides), the annual planned amount is
  simply `12 × monthly budget` for each category — nothing further to do once Settings/Monthly
  Budget are set.
- If some months have per-month overrides (section 5), those feed into the annual total for the
  months they apply to — e.g. a higher December budget for holidays will show up in that month's
  row and in the annual total, without inflating every other month.
- Use the **year arrows** at the top to move between years, and compare the current year against
  the previous one in the "Compared with `<year-1>`" panel.
- The "Month by month" table and "Annual category budget vs actual" table let you see where the
  year is trending versus plan without re-entering anything.

## 7. Examples: handling irregular or variable bills

The patterns above cover bills with a fixed schedule and a fixed amount. Here's how to handle a few
real-world cases that don't fit that mold, without needing any extra features.

### A bill that comes most months, but sometimes twice (e.g. fuel/"benzin")

1. **Recurring Bills page**: add one entry for it with:
   - Frequency: **Monthly**
   - Amount: whatever the "normal" month's fill-up costs
   - This gives you a reminder/due date each month on the Payment Calendar and in Forecasts —
     close enough, since it's not driving your actual budget numbers anyway.
2. **On months with a 2nd fill-up**: don't touch the Recurring Bill. Just go to **Transactions**
   and add one more plain Expense entry (same category, that month's date, that top-up's amount).
   It's completely independent of the recurring schedule — no conflict, no double-counting.
3. **Budget side** (Settings → Categories, or Monthly Budget page): set the category's **Monthly
   budget** to your realistic *average* monthly spend (e.g. if you expect roughly 14 fill-ups/year,
   that's `14 × price ÷ 12`, not just one fill-up's price). This is what actually drives your
   Monthly/Annual Budget plan vs. actual — the Recurring Bill entry itself doesn't affect it.

### A bill that comes a few times a year, on no fixed schedule (e.g. a bridge toll, ~5x/year)

1. **Category**: use an existing one (e.g. Transportation) or add a new one — no Recurring Bill
   entry needed here, since there's no real "frequency" to attach to it.
2. **Budget side**: estimate `expected count/year × typical price` and set that category's
   **Monthly budget** to the total divided by 12, so the Annual Budget page already reflects the
   full year's worth without you touching it directly. If you roughly know which months it tends
   to land in, use per-month overrides on the Monthly Budget page instead of spreading it evenly.
3. **Each time it actually happens**: add it as a plain **Transaction** (Expense, right category,
   that day's date and amount) — nothing to set up in advance.

### A bill that only one of you pays/owes (not split)

1. On the **Transactions** page (or **Recurring Bills** for a scheduled one), set **Responsibility**
   / **Sharing** to **Individual**, then pick which person owns the whole amount.
2. This keeps it out of the other person's settlement balance entirely — it won't show as
   something they owe, and on the Recurring Bills table it's labelled plainly as
   `Individual — <name> only` under "Each person's share" so it's easy to tell apart from a genuine
   (rare) 0% split.

## 8. Everything else

Once the above is set up, the rest follows the same pattern — set a target once, then let actual
transactions reconcile against it:

- **Savings / Sinking funds**: goals with a target amount and monthly target; log contributions as
  they happen.
- **Settlements**: record a payment between the two of you when balances need evening out (shown
  on the Dashboard as "Owes"/"Is owed").
- **Debts**: track balance, rate, and monthly payment for loans.
- **Forecasts**: a 12-month projection based on your current budgets and recurring bills.
- **Reports**: summaries across any period.

## 9. Don't forget

Save a version (Settings → Versions) once your initial setup feels right, and get into the habit
of a JSON backup export every so often — see
[BACKUP-AND-VERSIONS.md](./BACKUP-AND-VERSIONS.md).
