import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultData } from '../assets/js/data/defaults.js';
import { accountBalance, contributionsByPerson } from '../assets/js/services/accountService.js';
import { personBreakdown } from '../assets/js/services/calculationService.js';
import { balances, outstanding } from '../assets/js/services/settlementService.js';

const people = [{ id: 'p1', name: 'A', sharePercent: 50 }, { id: 'p2', name: 'B', sharePercent: 50 }];
const account = { id: 'acc1', name: 'Household', type: 'shared', archived: false };
const tx = (o = {}) => ({ id: 'x', title: 't', amount: 1000, type: 'expense', categoryId: 'c', date: '2026-11-05', paidBy: 'p1', status: 'paid', sharing: { method: 'equal' }, ...o });
const dataWith = (transactions, accounts = [account]) => ({ ...createDefaultData(), people, accounts, transactions });

test('a bill paid from a shared account still splits responsibility 50/50', () => {
  const d = dataWith([tx({ accountId: 'acc1' })]);
  const rows = personBreakdown(d, '2026-11');
  assert.equal(rows[0].responsible, 500);
  assert.equal(rows[1].responsible, 500);
});

test('transfers into a shared account count as paid instead of the expense itself, with no double counting', () => {
  const d = dataWith([
    tx({ accountId: 'acc1' }), // 1000 expense paid from the shared account, split equally
    tx({ id: 't1', type: 'transfer', amount: 500, paidBy: 'p1', accountId: 'acc1' }),
    tx({ id: 't2', type: 'transfer', amount: 500, paidBy: 'p2', accountId: 'acc1' }),
  ]);
  const rows = personBreakdown(d, '2026-11');
  // Each transferred exactly their share in, so paid == responsible for both and nobody owes anyone.
  assert.equal(rows[0].paid, 500);
  assert.equal(rows[1].paid, 500);
  assert.equal(rows[0].balance, 0);
  assert.equal(rows[1].balance, 0);
  assert.equal(outstanding(d), null);
});

test('uneven contributions to a shared account surface as a settlement balance', () => {
  const d = dataWith([
    tx({ accountId: 'acc1' }),
    tx({ id: 't1', type: 'transfer', amount: 1000, paidBy: 'p1', accountId: 'acc1' }),
  ]);
  const owe = outstanding(d);
  assert.deepEqual(owe, { debtor: 'p2', creditor: 'p1', amount: 500 });
});

test('expenses paid from a private account are attributed to the account owner like direct payments', () => {
  const d = dataWith([tx({ paidBy: 'p1', sharing: { method: 'individual', values: { p1: 100 } } })], [
    { id: 'priv', name: 'P1 wallet', type: 'private', owner: 'p1', archived: false },
  ]);
  const rows = balances({ ...d, transactions: [{ ...d.transactions[0], accountId: 'priv' }] });
  assert.equal(rows[0].paid, 1000);
  assert.equal(rows[1].paid, 0);
});

test('account balance is transfers/income in minus expenses/savings out', () => {
  const d = dataWith([
    { id: 't1', title: 'in', amount: 1000, type: 'transfer', categoryId: 'c', date: '2026-11-01', paidBy: 'p1', accountId: 'acc1', sharing: { method: 'individual', values: { p1: 100 } }, status: 'paid' },
    { id: 'e1', title: 'bill', amount: 300, type: 'expense', categoryId: 'c', date: '2026-11-02', paidBy: 'p1', accountId: 'acc1', sharing: { method: 'equal' }, status: 'paid' },
  ]);
  assert.equal(accountBalance(d, 'acc1'), 700);
});

test('contributionsByPerson sums each person\'s transfers into the account', () => {
  const d = dataWith([
    { id: 't1', title: 'in', amount: 600, type: 'transfer', categoryId: 'c', date: '2026-11-01', paidBy: 'p1', accountId: 'acc1', sharing: { method: 'individual', values: { p1: 100 } }, status: 'paid' },
    { id: 't2', title: 'in', amount: 400, type: 'transfer', categoryId: 'c', date: '2026-11-01', paidBy: 'p2', accountId: 'acc1', sharing: { method: 'individual', values: { p2: 100 } }, status: 'paid' },
  ]);
  assert.deepEqual(contributionsByPerson(d, 'acc1'), { p1: 600, p2: 400 });
});
