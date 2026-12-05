// In-browser version history: lets you save a labelled checkpoint of the current data and
// restore any earlier one later. Stored separately from the live data in its own LocalStorage key.
import type { AppData } from '../models/types.js';
import { generateId } from '../utils/idGenerator.js';
import { migrate } from './dataMigration.js';

const KEY = 'household-finance:versions';
const MAX_VERSIONS = 30;
export const AUTO_LABEL = 'Automatic daily snapshot';

export interface VersionMeta {
  id: string;
  timestamp: string;
  label: string;
  auto: boolean;
}

interface StoredVersion extends VersionMeta {
  data: string; // JSON snapshot of AppData at that point in time
}

function readAll(): StoredVersion[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeAll(versions: StoredVersion[]): void {
  // Stored oldest-first; keep only the most recent entries once over the cap.
  const trimmed = versions.slice(-MAX_VERSIONS);
  try { localStorage.setItem(KEY, JSON.stringify(trimmed)); } catch { /* quota: versioning is best-effort, main data save still works */ }
}

// Metadata only, newest first; the (larger) snapshot JSON is only read on restore.
export function listVersions(): VersionMeta[] {
  return readAll().map(({ data, ...meta }) => meta).reverse();
}

export function saveVersion(data: AppData, label: string, auto = false): void {
  const versions = readAll();
  versions.push({ id: generateId('ver'), timestamp: new Date().toISOString(), label: label.trim() || 'Version', auto, data: JSON.stringify(data) });
  writeAll(versions);
}

export function getVersionData(id: string): AppData | null {
  const found = readAll().find((v) => v.id === id);
  return found ? migrate(JSON.parse(found.data)) : null;
}

export function deleteVersion(id: string): void {
  writeAll(readAll().filter((v) => v.id !== id));
}

// Keeps at most one automatic snapshot per calendar day, taken the first time the app loads that day.
export function autoSnapshotIfNeeded(data: AppData): void {
  const today = new Date().toISOString().slice(0, 10);
  const hasToday = readAll().some((v) => v.auto && v.timestamp.slice(0, 10) === today);
  if (!hasToday) saveVersion(data, AUTO_LABEL, true);
}
