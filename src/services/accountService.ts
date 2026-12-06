import type { Account, AppData, Transaction } from '../models/types.js';
import { roundMoney } from '../utils/format.js';

export const isSharedAccount = (data: AppData, accountId: string | undefined): boolean =>
  !!accountId && data.accounts.some((a) => a.id === accountId && a.type === 'shared');

// Every transaction that moved money through this account: transfers in, and expenses/income/savings paid
// from or into it.
export function transactionsFor(data: AppData, accountId: string): Transaction[] {
  return data.transactions.filter((t) => t.accountId === accountId);
}

// Current balance = transfers in + income received, minus expenses/savings paid out of the account.
export function accountBalance(data: AppData, accountId: string): number {
  let balance = 0;
  for (const t of transactionsFor(data, accountId)) {
    if (t.type === 'transfer' || t.type === 'income') balance += t.amount;
    else balance -= t.amount;
  }
  return roundMoney(balance);
}

// For shared accounts: how much each person has transferred in, i.e. their contribution to the pot.
export function contributionsByPerson(data: AppData, accountId: string): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const t of transactionsFor(data, accountId)) {
    if (t.type !== 'transfer') continue;
    totals[t.paidBy] = roundMoney((totals[t.paidBy] ?? 0) + t.amount);
  }
  return totals;
}

export function totalTransferredIn(data: AppData, accountId: string): number {
  return roundMoney(transactionsFor(data, accountId).filter((t) => t.type === 'transfer').reduce((s, t) => s + t.amount, 0));
}

export function totalPaidOut(data: AppData, accountId: string): number {
  return roundMoney(transactionsFor(data, accountId).filter((t) => t.type === 'expense' || t.type === 'savings').reduce((s, t) => s + t.amount, 0));
}

export function accountName(data: AppData, accountId: string | undefined): string | null {
  if (!accountId) return null;
  const a = data.accounts.find((x) => x.id === accountId);
  return a ? a.name : null;
}

export function usedByTransactions(data: AppData, accountId: string): boolean {
  return data.transactions.some((t) => t.accountId === accountId);
}

export const accountOwnerName = (data: AppData, a: Account): string =>
  a.type === 'private' ? data.people.find((p) => p.id === a.owner)?.name ?? 'Unknown' : 'Shared';
