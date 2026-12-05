# Backup and versions

The app currently runs on a single browser, on a single computer, with no backend. That means
**you are the only safety net for your own data.** This document explains the two layers of
protection built in, and the discipline needed around them.

## Where your data actually lives

All data is one JSON object stored in this browser profile's LocalStorage. That means:

- It is **tied to this specific browser, on this specific computer**. It does not sync anywhere
  automatically, and does not show up if you open the app in a different browser or machine.
- **Clearing browser data, reinstalling the browser, or resetting Windows deletes it**, with
  nothing to recover from unless you have an export saved elsewhere.

## Layer 1: in-app Versions (Settings → Versions)

Quick checkpoints for undoing mistakes while you work, without leaving the browser:

- **Save version** stores a labelled snapshot of the current data (e.g. "Before December budget
  changes"). Label is optional.
- **Restore** replaces the current data with a chosen version. Your current data is always saved
  as its own version first ("Before restoring another version"), so restoring is never
  destructive — you can always move forward again afterwards.
- **One automatic snapshot per day** is taken silently the first time you open the app that day.
- Up to 30 versions are kept (oldest trimmed first). This is stored in the *same* LocalStorage as
  your main data, so it does **not** protect you from clearing browser data — only from your own
  in-app mistakes (bad edits, wanting to go back to an earlier point).

## Layer 2: JSON export/import (Settings → Backup and data)

Your actual safety net against losing the browser profile entirely:

- **Download JSON backup** exports the full dataset to a file, with the date in the filename
  (`household-finance-YYYY-MM-DD.json`).
- **Restore from JSON** re-imports a previously exported file (validated before being applied; a
  safety copy of what you had is kept in the browser first).

### Recommended habit

1. Export a backup **after any significant data-entry session**, at minimum weekly.
2. **Save the exported file somewhere other than this browser/computer** — a cloud-synced folder
   (OneDrive/Google Drive), a USB drive, etc. A file sitting only in `Downloads` on the same
   machine doesn't protect you if the machine itself has a problem.
3. Keep a few dated copies rather than overwriting a single file, in case a mistake makes it into
   an export before you notice.

## How this feeds into a future backend/database migration

See [SELF-HOSTING-ROADMAP.md](./SELF-HOSTING-ROADMAP.md) for the bigger picture. The short
version: when a backend exists, migrating is just **uploading your latest JSON export** — the
backend will reuse the same data shape and the same validation/migration logic
(`src/data/dataMigration.ts`) that the in-app Restore-from-JSON flow already uses. Keeping regular
exports now means zero data re-entry later.
