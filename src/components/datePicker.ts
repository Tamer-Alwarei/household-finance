// Fancy custom calendar dropdown that replaces native <input type="date"/"month">.
// The real value lives on a hidden <input>, so existing `querySelector('#id')` +
// 'change' listeners and form submissions keep working unchanged.
import { addMonthKey, daysInMonth, fmtDate, pad, parseDate, todayStr } from '../utils/dateUtils.js';
import { escapeHtml } from '../utils/format.js';

type PickerKind = 'date' | 'month';

export interface PickerOptions {
  id: string;
  name?: string;
  value: string;
  ariaLabel?: string;
  required?: boolean;
  small?: boolean;
  width?: string;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_SHORT = MONTHS.map((m) => m.slice(0, 3));

function formatDisplay(kind: PickerKind, value: string): string {
  if (!value) return kind === 'month' ? 'Select month' : 'Select date';
  if (kind === 'month') {
    const [y, m] = value.split('-').map(Number);
    return `${MONTHS_SHORT[m - 1]} ${y}`;
  }
  const { y, m, d } = parseDate(value);
  return `${d} ${MONTHS_SHORT[m - 1]} ${y}`;
}

function field(kind: PickerKind, opts: PickerOptions): string {
  const { id, value, width } = opts;
  const name = opts.name ?? id;
  const ariaLabel = opts.ariaLabel ?? (kind === 'month' ? 'Month' : 'Date');
  const sizeCls = opts.small ? ' form-control-sm' : '';
  const style = width ? ` style="width:${width}"` : '';
  return `<div class="hf-datepicker" data-hf-picker data-hf-kind="${kind}" data-hf-required="${!!opts.required}"${style}>
    <input type="hidden" name="${escapeHtml(name)}" id="${escapeHtml(id)}" value="${escapeHtml(value)}">
    <button type="button" class="form-control hf-dp-toggle${sizeCls} d-flex align-items-center justify-content-between gap-2" data-hf-toggle aria-haspopup="true" aria-expanded="false" aria-label="${escapeHtml(ariaLabel)}">
      <span data-hf-label>${escapeHtml(formatDisplay(kind, value))}</span>
      <i class="bi bi-calendar3"></i>
    </button>
    <div class="hf-dp-panel" data-hf-panel hidden></div>
  </div>`;
}

export const dateField = (opts: PickerOptions): string => field('date', opts);
export const monthField = (opts: PickerOptions): string => field('month', opts);

function renderDayPanel(cursorMonth: string, selected: string, clearable: boolean): string {
  const { y, m } = parseDate(`${cursorMonth}-01`);
  const firstWeekday = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Monday first
  const total = daysInMonth(y, m);
  const today = todayStr();
  const cells: string[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push('<span class="hf-dp-day hf-dp-day-empty"></span>');
  for (let d = 1; d <= total; d++) {
    const value = fmtDate(y, m, d);
    const cls = ['hf-dp-day'];
    if (value === selected) cls.push('hf-dp-day-selected');
    if (value === today) cls.push('hf-dp-day-today');
    cells.push(`<button type="button" class="${cls.join(' ')}" data-day="${value}">${d}</button>`);
  }
  return `
    <div class="hf-dp-header">
      <button type="button" class="hf-dp-nav" data-hf-nav="-1" aria-label="Previous month"><i class="bi bi-chevron-left"></i></button>
      <span class="hf-dp-title">${MONTHS[m - 1]} ${y}</span>
      <button type="button" class="hf-dp-nav" data-hf-nav="1" aria-label="Next month"><i class="bi bi-chevron-right"></i></button>
    </div>
    <div class="hf-dp-weekdays">${WEEKDAYS.map((w) => `<span>${w}</span>`).join('')}</div>
    <div class="hf-dp-grid">${cells.join('')}</div>
    <div class="hf-dp-footer">
      <button type="button" class="hf-dp-today-btn" data-hf-today>Today</button>
      ${clearable ? '<button type="button" class="hf-dp-clear-btn" data-hf-clear>Clear</button>' : ''}
    </div>`;
}

function renderMonthPanel(cursorMonth: string, selected: string, clearable: boolean): string {
  const year = Number(cursorMonth.slice(0, 4));
  const thisMonth = todayStr().slice(0, 7);
  const cells = MONTHS_SHORT.map((label, idx) => {
    const value = `${year}-${pad(idx + 1)}`;
    const cls = ['hf-dp-month'];
    if (value === selected) cls.push('hf-dp-month-selected');
    if (value === thisMonth) cls.push('hf-dp-month-today');
    return `<button type="button" class="${cls.join(' ')}" data-month="${value}">${label}</button>`;
  }).join('');
  return `
    <div class="hf-dp-header">
      <button type="button" class="hf-dp-nav" data-hf-nav="-12" aria-label="Previous year"><i class="bi bi-chevron-left"></i></button>
      <span class="hf-dp-title">${year}</span>
      <button type="button" class="hf-dp-nav" data-hf-nav="12" aria-label="Next year"><i class="bi bi-chevron-right"></i></button>
    </div>
    <div class="hf-dp-month-grid">${cells}</div>
    ${clearable ? '<div class="hf-dp-footer"><button type="button" class="hf-dp-clear-btn" data-hf-clear>Clear</button></div>' : ''}`;
}

function setupPicker(el: HTMLElement): void {
  if (el.dataset.hfBound) return;
  el.dataset.hfBound = '1';

  const kind = el.dataset.hfKind as PickerKind;
  const clearable = el.dataset.hfRequired !== 'true';
  const hidden = el.querySelector<HTMLInputElement>('input[type=hidden]')!;
  const toggleBtn = el.querySelector<HTMLButtonElement>('[data-hf-toggle]')!;
  const label = el.querySelector<HTMLElement>('[data-hf-label]')!;
  const panel = el.querySelector<HTMLElement>('[data-hf-panel]')!;
  let cursorMonth = (hidden.value || todayStr()).slice(0, 7);

  const render = () => {
    panel.innerHTML = kind === 'date' ? renderDayPanel(cursorMonth, hidden.value, clearable) : renderMonthPanel(cursorMonth, hidden.value, clearable);
  };
  const close = () => {
    panel.hidden = true;
    toggleBtn.setAttribute('aria-expanded', 'false');
    el.classList.remove('hf-open');
    document.removeEventListener('click', onOutside, true);
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', reposition, true);
    window.removeEventListener('scroll', reposition, true);
  };
  // Fixed positioning (computed from the toggle button, not CSS) lets the panel escape
  // `overflow: hidden` ancestors such as Bootstrap's scrollable modal content.
  const reposition = () => {
    const btnRect = toggleBtn.getBoundingClientRect();
    const panelRect = panel.getBoundingClientRect();
    const margin = 8;
    let left = btnRect.left;
    left = Math.min(left, window.innerWidth - panelRect.width - margin);
    left = Math.max(margin, left);
    let top = btnRect.bottom + margin;
    if (top + panelRect.height > window.innerHeight - margin) top = btnRect.top - panelRect.height - margin;
    panel.style.left = `${left}px`;
    panel.style.top = `${Math.max(margin, top)}px`;
  };
  const open = () => {
    cursorMonth = (hidden.value || todayStr()).slice(0, 7);
    render();
    panel.hidden = false;
    reposition();
    toggleBtn.setAttribute('aria-expanded', 'true');
    el.classList.add('hf-open');
    document.addEventListener('click', onOutside, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', reposition, true);
    window.addEventListener('scroll', reposition, true);
  };
  const onOutside = (e: MouseEvent) => {
    if (!el.contains(e.target as Node)) close();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
  };
  const commit = (value: string) => {
    hidden.value = value;
    label.textContent = formatDisplay(kind, value);
    hidden.dispatchEvent(new Event('change'));
    close();
  };

  toggleBtn.addEventListener('click', () => (panel.hidden ? open() : close()));
  panel.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const nav = target.closest<HTMLElement>('[data-hf-nav]');
    if (nav) {
      cursorMonth = addMonthKey(cursorMonth, Number(nav.dataset.hfNav));
      render();
      return;
    }
    if (target.closest('[data-hf-today]')) {
      commit(kind === 'date' ? todayStr() : todayStr().slice(0, 7));
      return;
    }
    if (target.closest('[data-hf-clear]')) { commit(''); return; }
    const day = target.closest<HTMLElement>('[data-day]');
    if (day) { commit(day.dataset.day!); return; }
    const month = target.closest<HTMLElement>('[data-month]');
    if (month) { commit(month.dataset.month!); return; }
  });
}

// Wires up every fancy picker rendered under `root`. Safe to call repeatedly;
// already-bound widgets (same DOM nodes) are skipped.
export function initPickers(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>('[data-hf-picker]').forEach(setupPicker);
}
