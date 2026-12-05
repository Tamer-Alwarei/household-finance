# Self-hosting roadmap (planned, not yet implemented)

This document captures the agreed direction for growing the app beyond a single-browser,
LocalStorage-only tool, once that becomes necessary. Nothing in this file is built yet — it's the
plan, for future reference.

## Current decision: stay single-device for now

As of now, the app is used by two people (`X1`/`X2`, configurable under Settings → Household),
**on one browser, on one computer**. No login, no accounts, no multi-device sync. See
[BACKUP-AND-VERSIONS.md](./BACKUP-AND-VERSIONS.md) for how data safety is handled in this mode.

## When it's time to grow: target architecture

```
Browser (existing TypeScript/Bootstrap UI, mostly unchanged)
   │  fetch() JSON over HTTP
   ▼
Backend API (Node.js + Express)
   │
   ▼
Database (SQLite file on the host PC)
```

### Hosting model: LAN-only, self-hosted on your own PC

- Server runs on your PC, bound to its LAN IP (e.g. `192.168.1.50:3000`).
- Household members open `http://<that-ip>:3000` from their own devices on the same Wi-Fi.
- The PC gets a **static local IP** reserved in the router's DHCP settings so the address never
  changes.
- **No port forwarding, no internet exposure.** This only works from devices on the same home
  network — there is no remote/away-from-home access in this plan. (If that's wanted later,
  Tailscale was discussed as the safe option — a private VPN mesh, no public open ports.)

### Why no login/accounts

Already decided: no user accounts, no passwords. Anyone on the LAN who opens the URL gets the one
shared household dataset. Simpler than building auth for a two-person household tool.

### Keeping the server always on

- Disable PC sleep (at least while plugged in).
- Run the Node process as a background service so it survives logouts and auto-restarts after a
  crash/reboot — e.g. PM2 (`pm2 start`, `pm2 startup`, `pm2 save`) or NSSM as a Windows service.
- Windows Firewall: allow inbound on the chosen port for the **private/LAN network profile only**.

### Data model changes needed

- Reuse the existing `AppData` shape as-is for the first cut: store it as a single JSON blob
  (SQLite `TEXT`/JSON column) rather than normalizing into per-entity tables immediately — this
  avoids a risky rewrite of `src/data/dataManager.ts` and all the pages/services that read it.
- Add a `revision` counter so the API can reject a `PUT` whose revision is stale, protecting
  against two browsers on the LAN silently overwriting each other's concurrent edits.
- Reuse `validateImport`/`migrate` from `src/data/dataMigration.ts` **server-side** too — client
  validation alone isn't enough once requests can come from anywhere on the LAN.

### Frontend changes needed

- Swap `src/data/storage.ts`'s `LocalStorageAdapter` for a new `RemoteStorageAdapter` implementing
  the same `StorageAdapter` interface (`load()`/`save()` via `fetch()`), so `DataManager` and every
  page above it needs no changes.
- `DataManager`'s load becomes async (currently synchronous `localStorage.getItem`) — add a loading
  state for the first render, and error handling for when the server is unreachable (PC asleep,
  Wi-Fi down).
- No real-time sync planned initially: refetch on tab focus/visibility change, plus a manual
  refresh button, to notice changes made from another browser on the LAN.

### Migrating existing data

The day the backend exists, import your latest JSON backup (see
[BACKUP-AND-VERSIONS.md](./BACKUP-AND-VERSIONS.md)) through the same validation path already used
by Settings → Restore from JSON — no manual re-entry.

### Explicitly out of scope for this plan

- Public/remote access from outside the house.
- Multiple separate households/accounts on the same server.
- Offline support with conflict resolution (much higher complexity; only worth it if offline use is
  actually needed).
