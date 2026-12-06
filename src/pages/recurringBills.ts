import { dataManager } from '../data/dataManager.js';
import type { AppData, Frequency, RecurringBill, SharingMethod } from '../models/types.js';
import { FREQUENCIES, annualCost, currentAmount, dueItems, monthlyEquivalent } from '../services/recurringService.js';
import { allocate } from '../services/calculationService.js';
import { validateSharing } from '../services/validationService.js';
import { openForm } from '../components/formModal.js';
import { confirmDialog } from '../components/confirmationDialog.js';
import { categoryBadge, emptyState, pageHeader, personOptions } from '../components/ui.js';
import { escapeHtml, formatMoney } from '../utils/format.js';
import { generateId } from '../utils/idGenerator.js';
import { addDays, todayStr } from '../utils/dateUtils.js';

type ColKey = 'frequency' | 'amount' | 'monthlyEq' | 'annual' | 'nextDue' | 'share';
const COLUMNS: { key: ColKey; label: string; cls?: string; align?: string }[] = [
  { key: 'frequency', label: 'Frequency', cls: 'd-none d-md-table-cell' },
  { key: 'amount', label: 'Amount', align: 'text-end' },
  { key: 'monthlyEq', label: 'Monthly eq.', cls: 'd-none d-lg-table-cell', align: 'text-end' },
  { key: 'annual', label: 'Annual', cls: 'd-none d-lg-table-cell', align: 'text-end' },
  { key: 'nextDue', label: 'Next due', cls: 'd-none d-md-table-cell' },
  { key: 'share', label: "Each person's share", cls: 'd-none d-xl-table-cell' },
];

// Kept at module level so filters/column choices survive re-renders (e.g. after a save).
const state = {
  search: '', category: '', frequency: '', status: '' as '' | 'active' | 'inactive', paidBy: '',
  columns: { frequency: true, amount: true, monthlyEq: true, annual: true, nextDue: true, share: true } as Record<ColKey, boolean>,
};

function visibleBills(data: AppData): RecurringBill[] {
  const q = state.search.trim().toLowerCase();
  return data.recurringBills
    .filter((b) => !state.category || b.categoryId === state.category)
    .filter((b) => !state.frequency || b.frequency === state.frequency)
    .filter((b) => !state.status || (state.status === 'active' ? b.active : !b.active))
    .filter((b) => !state.paidBy || b.paidBy === state.paidBy)
    .filter((b) => !q || b.name.toLowerCase().includes(q));
}

function statCard(label: string, value: string | number, valueCls = ''): string {
  return `<div class="card h-100"><div class="card-body"><div class="small text-body-secondary">${label}</div><div class="stat-value ${valueCls}">${value}</div></div></div>`;
}

function overviewHtml(data: AppData): string {
  const money = (n: number) => formatMoney(n, data.settings.currency);
  const active = data.recurringBills.filter((b) => b.active);
  const annualTotal = active.reduce((s, b) => s + annualCost(b), 0);
  const today = todayStr();
  // Wide back-window so long-overdue bills are still counted; items are already capped to active bills only.
  const items = dueItems(data, addDays(today, -800), addDays(today, 30));
  const overdueCount = items.filter((i) => i.overdue).length;
  const dueSoonCount = items.filter((i) => !i.overdue).length;
  return `<div class="row g-3 mb-3">
    <div class="col-6 col-xl-2">${statCard('Active bills', active.length)}</div>
    <div class="col-6 col-xl-2">${statCard('Overdue', overdueCount, overdueCount ? 'text-danger' : '')}</div>
    <div class="col-6 col-xl-2">${statCard('Due in 30 days', dueSoonCount)}</div>
    <div class="col-6 col-xl-3">${statCard('Expected annual cost', money(annualTotal))}</div>
    <div class="col-6 col-xl-3">${statCard('Monthly equivalent (planning value)', money(annualTotal / 12))}</div>
  </div>`;
}

function filtersHtml(data: AppData): string {
  const option = (v: string, l: string, current: string) => `<option value="${v}" ${v === current ? 'selected' : ''}>${escapeHtml(l)}</option>`;
  return `
  <div class="row g-2 mb-3 align-items-center">
    <div class="col-12 col-lg-3">
      <input type="search" class="form-control" id="rb-search" placeholder="Search name" value="${escapeHtml(state.search)}">
    </div>
    <div class="col-6 col-lg-2">
      <select class="form-select" id="rb-category" aria-label="Category"><option value="">All categories</option>${data.categories.map((c) => option(c.id, c.name, state.category)).join('')}</select>
    </div>
    <div class="col-6 col-lg-2">
      <select class="form-select" id="rb-frequency" aria-label="Frequency"><option value="">All frequencies</option>${FREQUENCIES.map((f) => option(f.value, f.label, state.frequency)).join('')}</select>
    </div>
    <div class="col-6 col-lg-2">
      <select class="form-select" id="rb-status" aria-label="Status">
        <option value="">All (active + inactive)</option>
        <option value="active" ${state.status === 'active' ? 'selected' : ''}>Active only</option>
        <option value="inactive" ${state.status === 'inactive' ? 'selected' : ''}>Inactive only</option>
      </select>
    </div>
    <div class="col-6 col-lg-2">
      <select class="form-select" id="rb-paidby" aria-label="Paid by"><option value="">Anyone</option>${data.people.map((p) => option(p.id, p.name, state.paidBy)).join('')}</select>
    </div>
    <div class="col-12 col-lg-1 text-lg-end">
      <div class="dropdown">
        <button class="btn btn-outline-secondary btn-sm dropdown-toggle" type="button" data-bs-toggle="dropdown" data-bs-auto-close="outside" aria-expanded="false">Columns</button>
        <ul class="dropdown-menu dropdown-menu-end p-2" style="min-width:12rem">
          ${COLUMNS.map((c) => `<li><label class="dropdown-item d-flex align-items-center gap-2 mb-0"><input type="checkbox" class="form-check-input m-0" data-col="${c.key}" ${state.columns[c.key] ? 'checked' : ''}> ${escapeHtml(c.label)}</label></li>`).join('')}
        </ul>
      </div>
    </div>
  </div>`;
}

function tableHtml(data: AppData): string {
  const money = (n: number) => formatMoney(n, data.settings.currency);
  const catName = (id: string) => data.categories.find((c) => c.id === id)?.name ?? id;
  const freqLabel = (f: Frequency) => FREQUENCIES.find((x) => x.value === f)!.label;
  const today = todayStr();
  const nextDue = (b: RecurringBill) => dueItems({ ...data, recurringBills: [b] }, today, addDays(today, 800)).find((i) => !i.paid)?.due ?? '-';
  const shareText = (b: RecurringBill) => {
    // Individual sharing means one person owes 100% and everyone else is 0 — label that plainly
    // instead of printing e.g. "X1 500 kr / X2 0 kr", which reads the same as a genuine 0 split.
    if (b.sharing.method === 'individual') {
      const ownerId = Object.keys(b.sharing.values ?? {}).find((id) => (b.sharing.values ?? {})[id] === 100);
      const owner = data.people.find((p) => p.id === ownerId);
      return `<span class="hf-pill hf-pill-neutral">Individual — ${escapeHtml(owner?.name ?? '?')} only</span>`;
    }
    const a = allocate({ id: '', title: '', amount: currentAmount(b), type: 'expense', categoryId: '', date: today, paidBy: b.paidBy, sharing: b.sharing, status: 'planned' }, data.people);
    return data.people.map((p) => `${escapeHtml(p.name)} ${money(a[p.id])}`).join(' / ');
  };
  const cellFor = (b: RecurringBill, key: ColKey): string => {
    switch (key) {
      case 'frequency': return freqLabel(b.frequency);
      case 'amount': return money(currentAmount(b));
      case 'monthlyEq': return money(monthlyEquivalent(b));
      case 'annual': return money(annualCost(b));
      case 'nextDue': return b.active ? nextDue(b) : '-';
      case 'share': return shareText(b);
    }
  };
  const cols = COLUMNS.filter((c) => state.columns[c.key]);
  const rows = visibleBills(data);
  const body = rows.length
    ? rows.map((b) => `<tr class="${b.active ? '' : 'text-body-secondary'}">
        <td>${escapeHtml(b.name)}<div class="small">${categoryBadge(catName(b.categoryId), b.categoryId)}${b.active ? '' : ' · inactive'}</div></td>
        ${cols.map((c) => `<td class="${c.cls ?? ''} ${c.align ?? ''}">${cellFor(b, c.key)}</td>`).join('')}
        <td class="text-end text-nowrap">
          <button class="hf-icon-btn hf-icon-btn-secondary" data-action="history" data-id="${b.id}" aria-label="Price history"><i class="bi bi-graph-up"></i></button>
          <button class="hf-icon-btn hf-icon-btn-secondary" data-action="edit" data-id="${b.id}" aria-label="Edit"><i class="bi bi-pencil-fill"></i></button>
          <button class="hf-icon-btn hf-icon-btn-danger" data-action="delete" data-id="${b.id}" aria-label="Delete"><i class="bi bi-trash-fill"></i></button></td></tr>`).join('')
    : `<tr><td colspan="${cols.length + 2}">${emptyState(data.recurringBills.length ? 'No recurring bills match the filters.' : 'No recurring bills yet.')}</td></tr>`;
  return `<div class="card"><div class="table-responsive"><table class="table align-middle mb-0">
    <thead><tr><th>Name</th>${cols.map((c) => `<th class="${c.cls ?? ''} ${c.align ?? ''}">${c.label}</th>`).join('')}<th></th></tr></thead>
    <tbody>${body}</tbody></table></div></div>`;
}

export function renderRecurringBills(container: HTMLElement): void {
  const { data } = dataManager;

  const refresh = () => {
    container.querySelector('#rb-overview')!.innerHTML = overviewHtml(dataManager.data);
    container.querySelector('#rb-table')!.innerHTML = tableHtml(dataManager.data);
  };

  container.innerHTML = `
    ${pageHeader('Recurring Bills', '<button class="btn btn-primary btn-sm" data-action="add"><i class="bi bi-plus-lg me-1"></i>Add bill</button>', 'Forecasts only. A payment becomes an actual transaction when marked paid.')}
    <div id="rb-overview">${overviewHtml(data)}</div>
    ${filtersHtml(data)}
    <div id="rb-table">${tableHtml(data)}</div>`;

  const on = (sel: string, ev: string, fn: (e: Event) => void) => container.querySelector(sel)!.addEventListener(ev, fn);
  on('#rb-search', 'input', (e) => { state.search = (e.target as HTMLInputElement).value; refresh(); });
  on('#rb-category', 'change', (e) => { state.category = (e.target as HTMLSelectElement).value; refresh(); });
  on('#rb-frequency', 'change', (e) => { state.frequency = (e.target as HTMLSelectElement).value; refresh(); });
  on('#rb-status', 'change', (e) => { state.status = (e.target as HTMLSelectElement).value as typeof state.status; refresh(); });
  on('#rb-paidby', 'change', (e) => { state.paidBy = (e.target as HTMLSelectElement).value; refresh(); });

  container.addEventListener('change', (e) => {
    const box = (e.target as HTMLElement).closest<HTMLInputElement>('[data-col]');
    if (!box) return;
    state.columns[box.dataset.col as ColKey] = box.checked;
    container.querySelector('#rb-table')!.innerHTML = tableHtml(dataManager.data);
  });

  container.onclick = async (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!btn) return;
    const bill = dataManager.data.recurringBills.find((b) => b.id === btn.dataset.id);
    const action = btn.dataset.action;
    if (action === 'add' || action === 'edit') openBillForm(bill);
    else if (action === 'delete' && bill && (await confirmDialog(`Delete "${bill.name}"? Payments already recorded stay in Transactions.`))) {
      dataManager.update((d) => (d.recurringBills = d.recurringBills.filter((b) => b.id !== bill.id)));
    } else if (action === 'history' && bill) {
      const money = (n: number) => formatMoney(n, dataManager.data.settings.currency);
      openForm({
        title: `Price history: ${bill.name}`,
        fields: [{ name: 'info', label: '', type: 'textarea', col: 'col-12', value: [...bill.amountHistory].sort((a, b) => a.from.localeCompare(b.from)).map((h) => `${h.from}: ${money(h.amount)}`).join('\n') }],
        onSave: () => undefined,
      });
    }
  };
}

function openBillForm(bill?: RecurringBill): void {
  const { data } = dataManager;
  const people = personOptions(data.people);
  const method = bill?.sharing.method ?? 'equal';
  const vals = bill?.sharing.values ?? {};
  openForm({
    title: bill ? 'Edit recurring bill' : 'Add recurring bill',
    fields: [
      { name: 'name', label: 'Name', type: 'text', value: bill?.name, required: true, col: 'col-12' },
      { name: 'amount', label: bill ? 'Amount (a change is effective from the date below)' : 'Amount', type: 'number', value: bill ? currentAmount(bill) : '', required: true },
      { name: 'effective', label: 'Price effective from', type: 'date', value: bill ? todayStr() : '' },
      { name: 'categoryId', label: 'Category', type: 'select', options: data.categories.map((c) => ({ v: c.id, l: c.name })), value: bill?.categoryId },
      { name: 'frequency', label: 'Frequency', type: 'select', options: FREQUENCIES.map((f) => ({ v: f.value, l: f.label })), value: bill?.frequency ?? 'monthly' },
      { name: 'startDate', label: 'Start date (first due date)', type: 'date', value: bill?.startDate ?? todayStr(), required: true },
      { name: 'endDate', label: 'End date (optional)', type: 'date', value: bill?.endDate },
      { name: 'paidBy', label: 'Paid by', type: 'select', options: people, value: bill?.paidBy },
      { name: 'method', label: 'Responsibility', type: 'select', value: method, options: [{ v: 'equal', l: 'Equal (default shares)' }, { v: 'percentage', l: 'Custom percentages' }, { v: 'fixed', l: 'Fixed amounts' }, { v: 'individual', l: 'Individual' }] },
      ...data.people.map((p) => ({ name: `share-${p.id}`, label: `${p.name}: % / amount / 100 if individual owner`, type: 'number' as const, value: vals[p.id] ?? '', help: 'Only used for non-equal sharing' })),
      { name: 'active', label: 'Active', type: 'checkbox', value: bill?.active ?? true },
      { name: 'notes', label: 'Notes', type: 'textarea', value: bill?.notes, col: 'col-12' },
    ],
    onSave: (v) => {
      const amount = Number(v.amount);
      if (!(amount > 0)) return 'Amount must be greater than 0.';
      const values: Record<string, number> = {};
      data.people.forEach((p) => (values[p.id] = Number(v[`share-${p.id}`]) || 0));
      const sharing = v.method === 'equal' ? { method: 'equal' as SharingMethod } : { method: v.method as SharingMethod, values };
      const err = validateSharing(sharing, amount, data.people);
      if (err) return err;
      dataManager.update((d) => {
        const target = bill ? d.recurringBills.find((b) => b.id === bill.id)! : ({ id: generateId('rb'), amountHistory: [{ from: v.startDate, amount }] } as RecurringBill);
        Object.assign(target, {
          name: v.name, categoryId: v.categoryId, frequency: v.frequency as Frequency, startDate: v.startDate,
          endDate: v.endDate || undefined, active: !!v.active, paidBy: v.paidBy, sharing, notes: v.notes || undefined,
        });
        // A price change adds a dated history entry; earlier prices and paid transactions stay untouched.
        if (bill && amount !== currentAmount(bill)) target.amountHistory.push({ from: v.effective || todayStr(), amount });
        if (!bill) d.recurringBills.push(target);
      });
    },
  });
}

