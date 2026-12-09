import { dataManager } from '../data/dataManager.js';
import type { Account, AppData, Sharing, SharingMethod, Transaction, TransactionType } from '../models/types.js';
import { validateTransaction } from '../services/validationService.js';
import { confirmDialog } from '../components/confirmationDialog.js';
import { dateField, initPickers } from '../components/datePicker.js';
import { ensureModal, hideModal, showModal } from '../components/modal.js';
import { monthCardRow, personBadge, pill, type MonthCardData } from '../components/ui.js';
import { accountName } from '../services/accountService.js';
import { dueItems, markPaid, monthlyEquivalent, type DueItem } from '../services/recurringService.js';
import { addDays, todayStr } from '../utils/dateUtils.js';
import { escapeHtml, formatMoney } from '../utils/format.js';
import { generateId } from '../utils/idGenerator.js';
type SortKey = 'date' | 'title' | 'category' | 'amount';

// Kept at module level so filters survive re-renders (e.g. after a save). `month` is empty by
// default (= no filter, show every date) since the month-card row is additive on top of the
// existing filters, not a replacement for "see everything".
const state = { search: '', type: '', category: '', month: '', cardYear: Number(todayStr().slice(0, 4)), sortKey: 'date' as SortKey, sortDir: -1, selected: new Set<string>(), dueSelected: new Set<string>(), dueTab: 'actual' as 'actual' | 'monthly' };

const dueKey = (billId: string, due: string) => `${billId}|${due}`;

// Unpaid recurring-bill occurrences, past year through the next 60 days — the pool the right-hand
// "mark as paid" panel picks from. Marking paid reuses the same markPaid() as the Payment Calendar,
// which is idempotent (a second call for an already-paid due date does nothing), so this can never
// create a duplicate transaction.
function pendingDue(data: AppData): DueItem[] {
  const today = todayStr();
  return dueItems(data, addDays(today, -365), addDays(today, 60)).filter((i) => !i.paid);
}

// "Actual" shows each bill's real due occurrence (what the Payment Calendar also shows) and is the
// only tab that can be marked paid. "Monthly" shows every active bill's evenly-spread monthly cost
// (reusing the same monthlyEquivalent() the Recurring Bills overview card uses) for bills whose
// real due amount only lands in some months (e.g. a quarterly bill) — a read-only budgeting view,
// not a list of things to mark paid, since there's no real due date attached to that number.
function dueActualHtml(data: AppData, money: (n: number) => string): string {
  const items = pendingDue(data);
  const allSelected = items.length > 0 && items.every((i) => state.dueSelected.has(dueKey(i.bill.id, i.due)));
  const rows = items.length
    ? items.map((i) => {
        const key = dueKey(i.bill.id, i.due);
        return `<label class="d-flex align-items-start gap-2 border-bottom py-2 mb-0">
          <input type="checkbox" class="form-check-input mt-1 due-select" data-key="${key}" ${state.dueSelected.has(key) ? 'checked' : ''}>
          <span class="flex-grow-1">
            <span class="d-block fw-semibold">${escapeHtml(i.bill.name)}</span>
            <span class="d-block small text-body-secondary">${i.due} · ${money(i.amount)}${i.overdue ? ' · <span class="text-danger">overdue</span>' : ''}</span>
          </span>
        </label>`;
      }).join('')
    : '<div class="small text-body-secondary">Nothing due.</div>';
  return `<div class="d-flex justify-content-between align-items-center mb-2">
      <span class="small text-body-secondary">Unpaid occurrences, newest first</span>
      ${items.length ? `<button type="button" class="btn btn-link btn-sm p-0" id="tx-due-selectall">${allSelected ? 'Clear' : 'Select all'}</button>` : ''}
    </div>
    <div class="flex-grow-1 overflow-auto" style="min-height:0">${rows}</div>
    <button type="button" class="btn btn-primary btn-sm w-100 mt-3" id="tx-due-mark" ${state.dueSelected.size ? '' : 'disabled'}>
      <i class="bi bi-check2-circle me-1"></i>${state.dueSelected.size ? `Mark ${state.dueSelected.size} as paid` : 'Mark selected as paid'}
    </button>`;
}

function dueMonthlyHtml(data: AppData, money: (n: number) => string): string {
  const bills = data.recurringBills.filter((b) => b.active).map((b) => ({ bill: b, monthly: monthlyEquivalent(b) })).sort((a, b) => b.monthly - a.monthly);
  const total = bills.reduce((s, b) => s + b.monthly, 0);
  const rows = bills.length
    ? bills.map(({ bill, monthly }) => `<div class="d-flex justify-content-between align-items-start border-bottom py-2">
          <span class="fw-semibold">${escapeHtml(bill.name)}</span>
          <span class="text-nowrap">${money(monthly)}<span class="text-body-secondary">/mo</span></span>
        </div>`).join('')
    : '<div class="small text-body-secondary">No active recurring bills.</div>';
  return `<div class="small text-body-secondary mb-2">Evenly spread cost per month, including bills not due this month</div>
    <div class="flex-grow-1 overflow-auto" style="min-height:0">${rows}</div>
    <div class="d-flex justify-content-between align-items-center fw-bold mt-3 pt-2 border-top">
      <span>Total</span><span>${money(total)}/mo</span>
    </div>`;
}

function dueSidebarHtml(): string {
  const { data } = dataManager;
  const money = (n: number) => formatMoney(n, data.settings.currency);
  return `<div class="card hf-due-panel d-flex flex-column"><div class="card-body d-flex flex-column flex-grow-1 overflow-hidden">
    <div class="d-flex justify-content-between align-items-center mb-2">
      <h2 class="h6 mb-0">Recurring bills due</h2>
    </div>
    <div class="btn-group btn-group-sm mb-2" role="group">
      <button type="button" class="btn ${state.dueTab === 'actual' ? 'btn-primary' : 'btn-outline-primary'}" data-due-tab="actual">Actual</button>
      <button type="button" class="btn ${state.dueTab === 'monthly' ? 'btn-primary' : 'btn-outline-primary'}" data-due-tab="monthly">Monthly amount</button>
    </div>
    ${state.dueTab === 'actual' ? dueActualHtml(data, money) : dueMonthlyHtml(data, money)}
  </div></div>`;
}

const TYPES: TransactionType[] = ['expense', 'income', 'savings', 'transfer'];
const STATUSES = ['planned', 'unpaid', 'paid', 'overdue'];
const METHODS: { value: SharingMethod; label: string }[] = [
  { value: 'equal', label: 'Equal (default shares)' },
  { value: 'percentage', label: 'Custom percentages' },
  { value: 'fixed', label: 'Fixed amounts' },
  { value: 'individual', label: 'Individual (one person)' },
];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// "None" plus every non-archived account (archived ones stay selectable only if already chosen,
// so existing history keeps showing its account).
function accountOptions(data: AppData, current: string | undefined): { v: string; l: string }[] {
  const label = (a: Account) => (a.type === 'shared' ? `${a.name} (shared)` : `${a.name} (${data.people.find((p) => p.id === a.owner)?.name ?? 'private'})`);
  const accounts = data.accounts.filter((a) => !a.archived || a.id === current);
  return [{ v: '', l: 'None' }, ...accounts.map((a) => ({ v: a.id, l: label(a) }))];
}

function visibleTransactions(): Transaction[] {
  const { data } = dataManager;
  const catName = (id: string) => data.categories.find((c) => c.id === id)?.name ?? id;
  const q = state.search.trim().toLowerCase();
  return data.transactions
    .filter((t) => (!state.type || t.type === state.type) && (!state.category || t.categoryId === state.category) && (!state.month || t.date.slice(0, 7) === state.month))
    .filter((t) => !q || `${t.title} ${t.notes ?? ''} ${catName(t.categoryId)}`.toLowerCase().includes(q))
    .sort((a, b) => {
      const va = state.sortKey === 'category' ? catName(a.categoryId) : a[state.sortKey];
      const vb = state.sortKey === 'category' ? catName(b.categoryId) : b[state.sortKey];
      return (va < vb ? -1 : va > vb ? 1 : 0) * state.sortDir;
    });
}

function tableRowsHtml(): string {
  const { data } = dataManager;
  const money = (n: number) => formatMoney(n, data.settings.currency);
  const catName = (id: string) => data.categories.find((c) => c.id === id)?.name ?? id;
  const personName = (id: string) => data.people.find((p) => p.id === id)?.name ?? id;
  const recurringName = (id: string) => data.recurringBills.find((b) => b.id === id)?.name ?? '';
  const rows = visibleTransactions();
  if (!rows.length) {
    return `<tr><td colspan="9" class="text-center text-body-secondary py-5">
      ${data.transactions.length ? 'No transactions match the filters.' : 'No transactions yet. Add one or load demo data on the Dashboard.'}
    </td></tr>`;
  }
  return rows.map((t) => `
    <tr>
      <td><input class="form-check-input row-select" type="checkbox" data-id="${t.id}" aria-label="Select" ${state.selected.has(t.id) ? 'checked' : ''}></td>
      <td class="text-nowrap">${t.date}</td>
      <td>${escapeHtml(t.title)}${t.recurringBillId ? ` <i class="bi bi-arrow-repeat text-body-secondary" title="From recurring bill: ${escapeHtml(recurringName(t.recurringBillId))}"></i>` : ''}<div class="d-md-none small text-body-secondary">${escapeHtml(catName(t.categoryId))}</div></td>
      <td class="d-none d-md-table-cell">${escapeHtml(catName(t.categoryId))}</td>
      <td class="d-none d-lg-table-cell">${escapeHtml(cap(t.type))}</td>
      <td class="d-none d-lg-table-cell">${personBadge(personName(t.paidBy), t.paidBy)}</td>
      <td class="d-none d-xl-table-cell">${escapeHtml(accountName(data, t.accountId) ?? '—')}</td>
      <td class="d-none d-xl-table-cell">${pill(t.status, t.status === 'paid' ? 'positive' : t.status === 'overdue' ? 'negative' : t.status === 'unpaid' ? 'warning' : 'neutral')}</td>
      <td class="text-end text-nowrap">${pill(`${t.type === 'income' ? '+' : ''}${money(t.amount)}`, t.type === 'income' ? 'positive' : 'neutral')}</td>
      <td class="text-end text-nowrap">
        <button class="hf-icon-btn hf-icon-btn-secondary" data-action="edit" data-id="${t.id}" aria-label="Edit"><i class="bi bi-pencil-fill"></i></button>
        <button class="hf-icon-btn hf-icon-btn-secondary" data-action="duplicate" data-id="${t.id}" aria-label="Duplicate"><i class="bi bi-copy"></i></button>
        <button class="hf-icon-btn hf-icon-btn-danger" data-action="delete" data-id="${t.id}" aria-label="Delete"><i class="bi bi-trash-fill"></i></button>
      </td>
    </tr>`).join('');
}

function sortHeader(key: SortKey, label: string, cls = ''): string {
  const arrow = state.sortKey === key ? (state.sortDir === 1 ? ' <i class="bi bi-caret-up-fill"></i>' : ' <i class="bi bi-caret-down-fill"></i>') : '';
  return `<th class="${cls}"><button class="btn btn-link p-0 text-reset fw-semibold text-decoration-none" data-sort="${key}">${label}${arrow}</button></th>`;
}

// Total expenses per month of the browsed year, across all transactions (ignores the search/type/
// category filters, same reasoning as the other pages' card figures: it reads as "the household's
// total for that month" regardless of what's currently being searched for).
function monthCardData(data: AppData, year: number): Record<string, MonthCardData> {
  const money = (n: number) => formatMoney(n, data.settings.currency);
  const totals: Record<string, number> = {};
  data.transactions.forEach((t) => {
    if (t.type !== 'expense' || Number(t.date.slice(0, 4)) !== year) return;
    const m = t.date.slice(0, 7);
    totals[m] = (totals[m] ?? 0) + t.amount;
  });
  const out: Record<string, MonthCardData> = {};
  for (let k = 0; k < 12; k++) {
    const m = `${year}-${String(k + 1).padStart(2, '0')}`;
    out[m] = { value: money(totals[m] ?? 0) };
  }
  return out;
}

export function renderTransactions(container: HTMLElement): void {
  const { data } = dataManager;
  const options = (items: { v: string; l: string }[], sel: string, all: string) =>
    `<option value="">${all}</option>` + items.map((i) => `<option value="${i.v}" ${i.v === sel ? 'selected' : ''}>${escapeHtml(i.l)}</option>`).join('');

  container.innerHTML = `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <h1 class="h3 mb-0">Transactions</h1>
      <div class="d-flex gap-2">
        <button class="btn btn-outline-secondary btn-sm" id="tx-export"><i class="bi bi-download me-1"></i>CSV</button>
        <button class="btn btn-outline-danger btn-sm" id="tx-bulk-delete" hidden></button>
        <button class="btn btn-primary btn-sm" id="tx-add"><i class="bi bi-plus-lg me-1"></i>Add</button>
      </div>
    </div>
    ${monthCardRow(state.cardYear, state.month, true, monthCardData(data, state.cardYear))}
    <div class="row g-2 mb-3">
      <div class="col-12 col-md-6 col-lg-5">
        <input type="search" class="form-control" id="tx-search" placeholder="Search title, notes, category" value="${escapeHtml(state.search)}">
      </div>
      <div class="col-6 col-md-3 col-lg-3">
        <select class="form-select" id="tx-type" aria-label="Type">${options(TYPES.map((t) => ({ v: t, l: cap(t) })), state.type, 'All types')}</select>
      </div>
      <div class="col-6 col-md-3 col-lg-4">
        <select class="form-select" id="tx-category" aria-label="Category">${options(data.categories.map((c) => ({ v: c.id, l: c.name })), state.category, 'All categories')}</select>
      </div>
    </div>
    <div class="row g-3">
      <div class="col-12 col-xl-8">
        <div class="card"><div class="table-responsive">
          <table class="table table-hover align-middle mb-0">
            <thead><tr>
              <th style="width:2rem"><input class="form-check-input" type="checkbox" id="tx-select-all" aria-label="Select all"></th>
              ${sortHeader('date', 'Date')}${sortHeader('title', 'Title')}${sortHeader('category', 'Category', 'd-none d-md-table-cell')}
              <th class="d-none d-lg-table-cell">Type</th><th class="d-none d-lg-table-cell">Paid by</th>
              <th class="d-none d-xl-table-cell">Account</th><th class="d-none d-xl-table-cell">Status</th>
              ${sortHeader('amount', 'Amount', 'text-end')}<th></th>
            </tr></thead>
            <tbody id="tx-body">${tableRowsHtml()}</tbody>
          </table>
        </div></div>
      </div>
      <div class="col-12 col-xl-4" id="tx-due-panel">${dueSidebarHtml()}</div>
    </div>`;

  const refresh = () => {
    container.querySelector('#tx-body')!.innerHTML = tableRowsHtml();
    updateBulkButton(container);
  };
  const on = (sel: string, ev: string, fn: (e: Event) => void) => container.querySelector(sel)!.addEventListener(ev, fn);

  on('#tx-search', 'input', (e) => { state.search = (e.target as HTMLInputElement).value; refresh(); });
  on('#tx-type', 'change', (e) => { state.type = (e.target as HTMLSelectElement).value; refresh(); });
  on('#tx-category', 'change', (e) => { state.category = (e.target as HTMLSelectElement).value; refresh(); });
  on('#tx-add', 'click', () => openForm());
  on('#tx-export', 'click', exportCsv);
  on('#tx-select-all', 'change', (e) => {
    const checked = (e.target as HTMLInputElement).checked;
    visibleTransactions().forEach((t) => (checked ? state.selected.add(t.id) : state.selected.delete(t.id)));
    refresh();
  });
  on('#tx-bulk-delete', 'click', async () => {
    const ids = [...state.selected];
    if (await confirmDialog(`Delete ${ids.length} selected transaction(s)?`)) {
      state.selected.clear();
      dataManager.deleteTransactions(ids);
    }
  });

  // Delegated listeners: rows are re-rendered often.
  container.onclick = async (e) => {
    const target = e.target as HTMLElement;
    const monthBtn = target.closest<HTMLElement>('[data-month]');
    if (monthBtn) { state.month = monthBtn.dataset.month!; if (state.month) state.cardYear = Number(state.month.slice(0, 4)); renderTransactions(container); return; }
    const yearNav = target.closest<HTMLElement>('[data-year-nav]');
    if (yearNav) { state.cardYear += Number(yearNav.dataset.yearNav); renderTransactions(container); return; }
    const sortBtn = target.closest<HTMLElement>('[data-sort]');
    if (sortBtn) {
      const key = sortBtn.dataset.sort as SortKey;
      state.sortDir = state.sortKey === key ? -state.sortDir : 1;
      state.sortKey = key;
      renderTransactions(container);
      return;
    }
    const dueTabBtn = target.closest<HTMLElement>('[data-due-tab]');
    if (dueTabBtn) {
      state.dueTab = dueTabBtn.dataset.dueTab as 'actual' | 'monthly';
      container.querySelector('#tx-due-panel')!.innerHTML = dueSidebarHtml();
      return;
    }
    if (target.closest('#tx-due-selectall')) {
      const items = pendingDue(dataManager.data);
      const allSelected = items.every((i) => state.dueSelected.has(dueKey(i.bill.id, i.due)));
      items.forEach((i) => (allSelected ? state.dueSelected.delete(dueKey(i.bill.id, i.due)) : state.dueSelected.add(dueKey(i.bill.id, i.due))));
      container.querySelector('#tx-due-panel')!.innerHTML = dueSidebarHtml();
      return;
    }
    if (target.closest('#tx-due-mark')) {
      const keys = [...state.dueSelected];
      state.dueSelected.clear();
      dataManager.update((d) => {
        for (const key of keys) {
          const [billId, due] = key.split('|');
          const bill = d.recurringBills.find((b) => b.id === billId);
          if (bill) markPaid(d, bill, due);
        }
      });
      return;
    }
    const btn = target.closest<HTMLElement>('[data-action]');
    if (!btn) return;
    const tx = dataManager.data.transactions.find((t) => t.id === btn.dataset.id);
    if (!tx) return;
    if (btn.dataset.action === 'edit') openForm(tx);
    else if (btn.dataset.action === 'duplicate') {
      dataManager.addTransaction({ ...tx, id: generateId(), title: `${tx.title} (copy)`, sharing: structuredClone(tx.sharing) });
    } else if (await confirmDialog(`Delete "${tx.title}"?`)) {
      state.selected.delete(tx.id);
      dataManager.deleteTransactions([tx.id]);
    }
  };
  container.onchange = (e) => {
    const box = e.target as HTMLInputElement;
    if (box.classList.contains('due-select')) {
      box.checked ? state.dueSelected.add(box.dataset.key!) : state.dueSelected.delete(box.dataset.key!);
      const markBtn = container.querySelector<HTMLButtonElement>('#tx-due-mark')!;
      markBtn.disabled = state.dueSelected.size === 0;
      markBtn.innerHTML = `<i class="bi bi-check2-circle me-1"></i>${state.dueSelected.size ? `Mark ${state.dueSelected.size} as paid` : 'Mark selected as paid'}`;
      const items = pendingDue(dataManager.data);
      const selAllBtn = container.querySelector<HTMLButtonElement>('#tx-due-selectall');
      if (selAllBtn) selAllBtn.textContent = items.length && items.every((i) => state.dueSelected.has(dueKey(i.bill.id, i.due))) ? 'Clear' : 'Select all';
      return;
    }
    if (!box.classList.contains('row-select')) return;
    box.checked ? state.selected.add(box.dataset.id!) : state.selected.delete(box.dataset.id!);
    updateBulkButton(container);
  };
  updateBulkButton(container);
  sizeDuePanel(container);
}

// The side panel's max-height has to be based on where it actually starts on screen (below the
// header, the page title row and the filter row — whatever happens to be above it), not just the
// header height; otherwise on a short table there's still extra space below the fold and the page
// scrolls just to reveal the bottom of the panel even though nothing on the table needed it.
let resizeHandler: (() => void) | null = null;
function sizeDuePanel(container: HTMLElement): void {
  const panel = container.querySelector<HTMLElement>('#tx-due-panel');
  if (!panel) return;
  const apply = () => {
    if (!document.body.contains(panel) || window.innerWidth < 1200) { panel.style.removeProperty('--hf-due-panel-maxh'); return; }
    const top = panel.getBoundingClientRect().top;
    panel.style.setProperty('--hf-due-panel-maxh', `calc(100vh - ${Math.round(top)}px - 1rem)`);
  };
  apply();
  if (resizeHandler) window.removeEventListener('resize', resizeHandler);
  resizeHandler = apply;
  window.addEventListener('resize', resizeHandler);
}

function updateBulkButton(container: HTMLElement): void {
  const btn = container.querySelector<HTMLButtonElement>('#tx-bulk-delete')!;
  btn.hidden = state.selected.size === 0;
  btn.innerHTML = `<i class="bi bi-trash me-1"></i>Delete (${state.selected.size})`;
}

function csvCell(v: string | number): string {
  return `"${String(v).replace(/"/g, '""')}"`;
}

function exportCsv(): void {
  const { data } = dataManager;
  const catName = (id: string) => data.categories.find((c) => c.id === id)?.name ?? id;
  const personName = (id: string) => data.people.find((p) => p.id === id)?.name ?? id;
  const lines = [['Date', 'Title', 'Type', 'Category', 'Paid by', 'Account', 'Status', 'Amount', 'Notes'].join(',')];
  for (const t of visibleTransactions()) {
    lines.push([t.date, t.title, t.type, catName(t.categoryId), personName(t.paidBy), accountName(data, t.accountId) ?? '', t.status, t.amount, t.notes ?? ''].map(csvCell).join(','));
  }
  const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'transactions.csv' });
  a.click();
  URL.revokeObjectURL(url);
}

const FORM_SHELL = `
  <div class="modal-dialog modal-dialog-scrollable modal-fullscreen-sm-down"><form class="modal-content" id="tx-form" novalidate>
    <div class="modal-header"><h5 class="modal-title" id="tx-form-title"></h5>
      <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
    <div class="modal-body" id="tx-form-body"></div>
    <div class="modal-footer">
      <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
      <button type="submit" class="btn btn-primary">Save</button>
    </div>
  </form></div>`;

function openForm(existing?: Transaction): void {
  const { data } = dataManager;
  const modal = ensureModal('tx-modal', FORM_SHELL);
  const tx: Transaction = existing ?? {
    id: generateId(), title: '', amount: 0, type: 'expense', categoryId: data.categories[0]?.id ?? '',
    date: new Date().toISOString().slice(0, 10), paidBy: data.people[0].id,
    sharing: { method: data.settings.defaultSharing.method }, status: 'paid',
  };
  modal.querySelector('#tx-form-title')!.textContent = existing ? 'Edit transaction' : 'Add transaction';
  const sel = (name: string, items: { v: string; l: string }[], cur: string) =>
    `<select class="form-select" name="${name}" id="f-${name}">${items.map((i) => `<option value="${i.v}" ${i.v === cur ? 'selected' : ''}>${escapeHtml(i.l)}</option>`).join('')}</select>`;

  modal.querySelector('#tx-form-body')!.innerHTML = `
    <div class="alert alert-danger" id="tx-error" hidden role="alert"></div>
    <div class="row g-3">
      <div class="col-12"><label class="form-label" for="f-title">Title</label>
        <input class="form-control" name="title" id="f-title" value="${escapeHtml(tx.title)}" required></div>
      <div class="col-12 col-sm-6"><label class="form-label" for="f-amount">Amount (${data.settings.currency})</label>
        <input class="form-control" type="number" step="0.01" min="0" name="amount" id="f-amount" value="${tx.amount || ''}" required></div>
      <div class="col-12 col-sm-6"><label class="form-label" for="f-date">Date</label>
        ${dateField({ id: 'f-date', name: 'date', value: tx.date, ariaLabel: 'Date', required: true })}</div>
      <div class="col-12 col-sm-6"><label class="form-label" for="f-type">Type</label>${sel('type', TYPES.map((t) => ({ v: t, l: cap(t) })), tx.type)}</div>
      <div class="col-12 col-sm-6"><label class="form-label" for="f-categoryId">Category</label>${sel('categoryId', data.categories.map((c) => ({ v: c.id, l: c.name })), tx.categoryId)}</div>
      <div class="col-12 col-sm-6"><label class="form-label" for="f-paidBy">Paid by / recipient</label>${sel('paidBy', data.people.map((p) => ({ v: p.id, l: p.name })), tx.paidBy)}</div>
      <div class="col-12 col-sm-6"><label class="form-label" for="f-accountId" id="f-accountId-label">Account</label>${sel('accountId', accountOptions(data, tx.accountId), tx.accountId ?? '')}</div>
      <div class="col-12 col-sm-6"><label class="form-label" for="f-status">Status</label>${sel('status', STATUSES.map((s) => ({ v: s, l: cap(s) })), tx.status)}</div>
      <div class="col-12" id="sharing-section">
        <label class="form-label" for="f-method">Responsibility (who owes the expense)</label>
        ${sel('method', METHODS.map((m) => ({ v: m.value, l: m.label })), tx.sharing.method)}
        <div class="row g-2 mt-1" id="sharing-detail"></div>
      </div>
      <div class="col-12"><label class="form-label" for="f-notes">Notes</label>
        <textarea class="form-control" name="notes" id="f-notes" rows="2">${escapeHtml(tx.notes ?? '')}</textarea></div>
    </div>`;

  initPickers(modal);
  const form = modal.querySelector<HTMLFormElement>('#tx-form')!;
  const field = <T extends HTMLElement>(id: string) => form.querySelector<T>(`#f-${id}`)!;

  const renderSharingDetail = (method: SharingMethod, values: Record<string, number>) => {
    const detail = form.querySelector('#sharing-detail')!;
    if (method === 'equal') {
      detail.innerHTML = `<div class="col-12 small text-body-secondary">Split using the default shares: ${data.people.map((p) => `${escapeHtml(p.name)} ${p.sharePercent}%`).join(', ')}.</div>`;
    } else if (method === 'individual') {
      const cur = data.people.find((p) => values[p.id] === 100)?.id ?? data.people[0].id;
      detail.innerHTML = `<div class="col-12"><select class="form-select" name="responsible" aria-label="Responsible person">${data.people.map((p) => `<option value="${p.id}" ${p.id === cur ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('')}</select></div>`;
    } else {
      detail.innerHTML = data.people.map((p) => `
        <div class="col-12 col-sm-6"><div class="input-group">
          <span class="input-group-text">${escapeHtml(p.name)}</span>
          <input class="form-control" type="number" step="0.01" min="0" data-person="${p.id}" aria-label="${escapeHtml(p.name)} share" value="${values[p.id] ?? ''}">
          <span class="input-group-text">${method === 'percentage' ? '%' : data.settings.currency}</span>
        </div></div>`).join('');
    }
  };
  const readSharing = (): Sharing => {
    const method = field<HTMLSelectElement>('method').value as SharingMethod;
    if (method === 'equal') return { method };
    if (method === 'individual') {
      const who = form.querySelector<HTMLSelectElement>('[name=responsible]')!.value;
      return { method, values: { [who]: 100 } };
    }
    const values: Record<string, number> = {};
    form.querySelectorAll<HTMLInputElement>('[data-person]').forEach((i) => (values[i.dataset.person!] = Number(i.value) || 0));
    return { method, values };
  };
  // Sharing only matters for expenses; other types belong to the recipient/payer alone.
  // The account field doubles as "which account was this paid from/into" (optional) and, for
  // transfers, as the required destination account that receives the contribution.
  const syncType = () => {
    const type = field<HTMLSelectElement>('type').value as TransactionType;
    form.querySelector<HTMLElement>('#sharing-section')!.hidden = type !== 'expense';
    form.querySelector<HTMLElement>('#f-accountId-label')!.textContent = type === 'transfer' ? 'Transfer to account' : 'Account (optional)';
  };

  renderSharingDetail(tx.sharing.method, tx.sharing.values ?? {});
  syncType();
  field('method').addEventListener('change', () => renderSharingDetail(field<HTMLSelectElement>('method').value as SharingMethod, {}));
  field('type').addEventListener('change', syncType);

  form.onsubmit = (e) => {
    e.preventDefault();
    const type = field<HTMLSelectElement>('type').value as TransactionType;
    const paidBy = field<HTMLSelectElement>('paidBy').value;
    const updated: Transaction = {
      ...tx,
      title: field<HTMLInputElement>('title').value.trim(),
      amount: Number(field<HTMLInputElement>('amount').value),
      date: field<HTMLInputElement>('date').value,
      type, paidBy,
      categoryId: field<HTMLSelectElement>('categoryId').value,
      status: field<HTMLSelectElement>('status').value as Transaction['status'],
      notes: field<HTMLTextAreaElement>('notes').value.trim() || undefined,
      accountId: field<HTMLSelectElement>('accountId').value || undefined,
      sharing: type === 'expense' ? readSharing() : { method: 'individual', values: { [paidBy]: 100 } },
    };
    const error = validateTransaction(updated, data.people);
    const box = form.querySelector<HTMLElement>('#tx-error')!;
    box.hidden = !error;
    if (error) { box.textContent = error; return; }
    existing ? dataManager.updateTransaction(updated) : dataManager.addTransaction(updated);
    hideModal(modal);
  };
  showModal(modal);
}
