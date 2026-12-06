import { dataManager } from '../data/dataManager.js';
import type { Account, AccountType } from '../models/types.js';
import { accountBalance, accountOwnerName, contributionsByPerson, totalPaidOut, totalTransferredIn, usedByTransactions } from '../services/accountService.js';
import { openForm } from '../components/formModal.js';
import { confirmDialog } from '../components/confirmationDialog.js';
import { emptyState, pageHeader, personBadge, personOptions } from '../components/ui.js';
import { escapeHtml, formatMoney } from '../utils/format.js';
import { generateId } from '../utils/idGenerator.js';
import { todayStr } from '../utils/dateUtils.js';

const TYPE_OPTIONS: { v: AccountType; l: string }[] = [
  { v: 'shared', l: 'Shared (both of you pay into it)' },
  { v: 'private', l: 'Private (belongs to one person)' },
];

export function renderAccounts(container: HTMLElement): void {
  const { data } = dataManager;
  const money = (n: number) => formatMoney(n, data.settings.currency);
  const totalBalance = data.accounts.filter((a) => !a.archived).reduce((s, a) => s + accountBalance(data, a.id), 0);

  const card = (a: Account) => {
    const balance = accountBalance(data, a.id);
    const transferredIn = totalTransferredIn(data, a.id);
    const paidOut = totalPaidOut(data, a.id);
    const contributions = a.type === 'shared' ? contributionsByPerson(data, a.id) : {};
    const contributionRows = data.people
      .filter((p) => contributions[p.id])
      .map((p) => `<div class="d-flex justify-content-between small"><span>${personBadge(p.name, p.id)}</span><span>${money(contributions[p.id])}</span></div>`)
      .join('');
    const deletable = !usedByTransactions(data, a.id);
    return `<div class="col-12 col-lg-6"><div class="card h-100 ${a.archived ? 'opacity-50' : ''}"><div class="card-body">
      <div class="d-flex justify-content-between align-items-start">
        <h2 class="h5 mb-1"><i class="bi bi-${a.icon || (a.type === 'shared' ? 'bank2' : 'wallet2')} me-1"></i>${escapeHtml(a.name)}${a.archived ? ' (archived)' : ''}</h2>
        <span class="badge text-bg-light border">${escapeHtml(accountOwnerName(data, a))}</span>
      </div>
      <div class="stat-value mb-2">${money(balance)}</div>
      <div class="small text-body-secondary">Transferred in: ${money(transferredIn)} · Paid out: ${money(paidOut)}</div>
      ${a.type === 'shared' ? `<div class="mt-2"><div class="small fw-semibold mb-1">Contributions</div>${contributionRows || '<div class="small text-body-secondary">No transfers recorded yet.</div>'}</div>` : ''}
      <div class="mt-3 d-flex flex-wrap gap-1">
        <button class="btn btn-sm btn-success" data-action="transfer" data-id="${a.id}">Record transfer in</button>
        <button class="hf-icon-btn hf-icon-btn-secondary" data-action="edit" data-id="${a.id}" aria-label="Edit"><i class="bi bi-pencil-fill"></i></button>
        <button class="hf-icon-btn hf-icon-btn-secondary" data-action="archive" data-id="${a.id}" aria-label="${a.archived ? 'Restore' : 'Archive'}"><i class="bi bi-archive-fill"></i></button>
        ${deletable ? `<button class="hf-icon-btn hf-icon-btn-danger" data-action="delete" data-id="${a.id}" aria-label="Delete"><i class="bi bi-trash-fill"></i></button>` : ''}
      </div>
    </div></div></div>`;
  };

  container.innerHTML = `
    ${pageHeader('Accounts', '<button class="btn btn-primary btn-sm" data-action="add"><i class="bi bi-plus-lg me-1"></i>Add account</button>', `Total across active accounts: ${money(totalBalance)}`)}
    <div class="row g-3">${data.accounts.length ? data.accounts.map(card).join('') : `<div class="col-12">${emptyState('No accounts yet. Add a shared bank account you both pay bills from, or a private one.')}</div>`}</div>
    <p class="small text-body-secondary mt-3">Bills paid from a shared account still split by each category's responsibility rule on the Transactions page; what each of you transferred into the account is tracked here and counted as your contribution on Settlements instead of double-counting the bill.</p>`;

  container.onclick = async (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!btn) return;
    const acc = data.accounts.find((x) => x.id === btn.dataset.id);
    const act = btn.dataset.action;
    if (act === 'add' || (act === 'edit' && acc)) openAccountForm(acc);
    else if (act === 'archive' && acc) dataManager.update(() => (acc.archived = !acc.archived));
    else if (act === 'delete' && acc && (await confirmDialog(`Delete account "${acc.name}"?`))) {
      dataManager.update((d) => (d.accounts = d.accounts.filter((x) => x.id !== acc.id)));
    } else if (act === 'transfer' && acc) {
      openForm({
        title: `Transfer into ${acc.name}`,
        fields: [
          { name: 'date', label: 'Date', type: 'date', value: todayStr(), required: true },
          { name: 'amount', label: 'Amount', type: 'number', required: true },
          { name: 'from', label: 'From', type: 'select', options: personOptions(data.people), value: data.people[0].id },
          { name: 'note', label: 'Note', type: 'text', col: 'col-12' },
        ],
        onSave: (v) => {
          const amount = Number(v.amount);
          if (!(amount > 0)) return 'Amount must be greater than 0.';
          dataManager.update((d) => d.transactions.push({
            id: generateId('t'), title: `Transfer to ${acc.name}`, amount, type: 'transfer',
            categoryId: d.categories[0]?.id ?? '', date: v.date, paidBy: v.from, accountId: acc.id,
            sharing: { method: 'individual', values: { [v.from]: 100 } }, status: 'paid', notes: v.note || undefined,
          }));
        },
      });
    }
  };
}

function openAccountForm(acc?: Account): void {
  const { data } = dataManager;
  openForm({
    title: acc ? 'Edit account' : 'Add account',
    fields: [
      { name: 'name', label: 'Name', type: 'text', value: acc?.name, required: true, col: 'col-12' },
      { name: 'type', label: 'Type', type: 'select', options: TYPE_OPTIONS.map((o) => ({ v: o.v, l: o.l })), value: acc?.type ?? 'shared' },
      { name: 'owner', label: 'Owner (private accounts only)', type: 'select', options: personOptions(data.people), value: acc?.owner ?? data.people[0].id },
      { name: 'icon', label: 'Icon (Bootstrap icon name)', type: 'text', value: acc?.icon ?? 'bank2' },
    ],
    onSave: (v) => {
      if (!v.name.trim()) return 'Name is required.';
      dataManager.update((d) => {
        const a = acc ? d.accounts.find((x) => x.id === acc.id)! : ({ id: generateId('acc'), archived: false } as Account);
        Object.assign(a, { name: v.name.trim(), type: v.type as AccountType, owner: v.type === 'private' ? v.owner : undefined, icon: v.icon || 'bank2' });
        if (!acc) d.accounts.push(a);
      });
    },
  });
}
