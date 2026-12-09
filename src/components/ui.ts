import { monthField } from './datePicker.js';
import { escapeHtml } from '../utils/format.js';

export function pageHeader(title: string, actionsHtml = '', subtitle = ''): string {
  return `<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
    <div><h1 class="h3 mb-0">${escapeHtml(title)}</h1>${subtitle ? `<div class="text-body-secondary">${escapeHtml(subtitle)}</div>` : ''}</div>
    <div class="d-flex flex-wrap gap-2">${actionsHtml}</div></div>`;
}

export function emptyState(message: string): string {
  return `<div class="text-center text-body-secondary py-4">${escapeHtml(message)}</div>`;
}

export function progressBar(percent: number, status: 'ok' | 'warning' | 'exceeded' = 'ok', label = ''): string {
  const cls = { ok: 'bg-success', warning: 'bg-warning', exceeded: 'bg-danger' }[status];
  return `<div class="progress" role="progressbar" aria-label="${escapeHtml(label)}" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100"><div class="progress-bar ${cls}" style="width:${Math.min(percent, 100)}%"></div></div>`;
}

// Colored pill for a value in a table/card, e.g. money amounts or percentages that carry a sign/status.
// `text` is trusted pre-formatted content (money/percent strings), not user input, so it is not escaped here.
export function pill(text: string, tone: 'positive' | 'negative' | 'warning' | 'neutral' = 'neutral'): string {
  return `<span class="hf-pill hf-pill-${tone}">${text}</span>`;
}

export function downloadFile(name: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
}

// Month input shared by several pages.
export function monthPicker(id: string, value: string): string {
  return monthField({ id, value, ariaLabel: 'Month', small: true, width: '11rem' });
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Optional per-month figure shown inside a month card (e.g. total due, total spent). `danger`
// highlights a month worth calling out (e.g. well above average), matching the existing red
// accent used elsewhere for overdue/exceeded states.
export interface MonthCardData { value: string; danger?: boolean }

// Row of 12 clickable month "cards" for one calendar year, with < > arrows to browse other years.
// `selectedMonth` is the full "YYYY-MM" currently in effect. `allowAll` adds an "All months" chip
// (selected when `selectedMonth` is empty) for pages where "no month filter" is a valid default
// (e.g. Transactions, Recurring Bills), as opposed to pages that always show exactly one month
// (Monthly Budget, Payment Calendar), where it should be omitted. `data`, when given, maps
// "YYYY-MM" to a figure rendered inside that month's card (callers compute whatever is most
// relevant to their page, e.g. total due or total spent) so the row doubles as an at-a-glance
// mini-overview, not just a picker.
export function monthCardRow(year: number, selectedMonth: string, allowAll = false, data?: Record<string, MonthCardData>): string {
  const cards = MONTH_NAMES.map((name, i) => {
    const m = `${year}-${String(i + 1).padStart(2, '0')}`;
    const d = data?.[m];
    return `<button type="button" class="hf-month-card ${m === selectedMonth ? 'active' : ''} ${d?.danger ? 'hf-month-card-danger' : ''}" data-month="${m}">
      <span class="hf-month-card-name">${name}</span>
      ${d ? `<span class="hf-month-card-value">${d.value}</span>` : ''}
    </button>`;
  }).join('');
  const all = allowAll ? `<button type="button" class="hf-month-card hf-month-card-all ${selectedMonth ? '' : 'active'}" data-month=""><span class="hf-month-card-name">All</span></button>` : '';
  return `<div class="d-flex flex-wrap align-items-stretch gap-2 mb-3">
    <button type="button" class="hf-icon-btn hf-icon-btn-secondary align-self-center" data-year-nav="-1" aria-label="Previous year"><i class="bi bi-chevron-left"></i></button>
    <span class="fw-semibold text-center align-self-center" style="min-width:3.5rem">${year}</span>
    <button type="button" class="hf-icon-btn hf-icon-btn-secondary align-self-center" data-year-nav="1" aria-label="Next year"><i class="bi bi-chevron-right"></i></button>
    <div class="d-flex flex-wrap gap-2">${all}${cards}</div>
  </div>`;
}

export const personOptions = (people: { id: string; name: string }[], extra: { v: string; l: string }[] = []) =>
  [...extra, ...people.map((p) => ({ v: p.id, l: p.name }))];

// Small palette of purple/violet-adjacent hues so each person gets a distinct, consistent avatar color.
const AVATAR_COLORS = ['#7c3aed', '#a855f7', '#c026d3', '#4f46e5', '#0ea5e9', '#0d9488', '#db2777', '#f59e0b'];

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

// Deterministic color per person id/name, used for both the avatar circle and any matching accents.
export function personColor(id: string): string {
  return AVATAR_COLORS[hashString(id) % AVATAR_COLORS.length];
}

// Renders a small initials avatar next to a person's name, used anywhere a person is listed (tables, cards).
export function personBadge(name: string, id = name): string {
  const initials = name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';
  return `<span class="hf-person"><span class="hf-avatar" style="background:${personColor(id)}">${escapeHtml(initials)}</span>${escapeHtml(name)}</span>`;
}

// Separate palette from AVATAR_COLORS so category dots never look like a person color by coincidence.
const CATEGORY_COLORS = ['#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#be185d', '#65a30d', '#ea580c', '#4338ca'];

// Deterministic color per category id, so the same category always gets the same dot without
// needing a manually-picked color stored on the category itself.
export function categoryColor(id: string): string {
  return CATEGORY_COLORS[hashString(id) % CATEGORY_COLORS.length];
}

// Small colored dot + name, used anywhere a category needs an at-a-glance color (tables, filters).
export function categoryBadge(name: string, id: string): string {
  return `<span class="hf-category"><span class="hf-dot" style="background:${categoryColor(id)}"></span>${escapeHtml(name)}</span>`;
}
