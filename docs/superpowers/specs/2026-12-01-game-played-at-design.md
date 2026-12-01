# Accurate `played_at` + admin edit — design

## Why

Game order drives Elo. Today the log form sends only a date, so every standard
game is stored at 00:00 UTC; same-day order silently falls back to game id
(entry order). Admins need real times and a way to correct order.

## Goals

- New standard games store a real `played_at`.
- Recover real times for past games where it is safe.
- Admins can edit a game's `played_at` on `/games`; list re-sorts, Elo recomputes.

## Non-goals / anti-goals

- No drag-to-reorder.
- Never move a past game to a different day (backdated games must keep their date).
- Tournament games untouched (they already get `now()` on result entry).

## Approaches considered

1. Timestamp edit only — awkward while all times are midnight. **Picked, combined
   with fixing how `played_at` is stored**, which makes timestamps meaningful.
2. Drag to reorder — fiddly on mobile, breaks across the 12-per-page pager.
3. Date + ↑/↓ swap within a day — workable, but unnecessary once times are real.

## Design

1. **Logging today** (`/log`, date = today): `played_at = now()`.
2. **Logging an earlier date:** a required choice **🍽 Noon (13:00)** /
   **☀️ Afternoon (17:00)**, no default. Stored as that wall-clock time in
   `Europe/Amsterdam` (DST-aware), converted to UTC. Ties in a slot keep id order.
   Server validates the slot.
3. **Backfill migration:** for `tournament_id IS NULL` games where `played_at`
   is exactly midnight UTC **and** `played_at`'s UTC date = `created_at`'s UTC
   date → `played_at = created_at`. All other games left alone (backdated ones
   stay at midnight; admin fixes by hand if wanted).
4. **Admin edit on `/games`:** ✏️ next to 🗑 (admin-only, non-tournament games)
   opens a date + time input (Amsterdam local). New `?/setPlayedAt` action,
   `requireAdmin`, validates input, rejects tournament games. Elo recomputes on
   load as with delete.
5. **Display:** admins see the time next to the date on `/games`.

## Left to the builder

- Exact UI of the slot choice and the inline edit (reuse `Segmented`, existing
  styles).
- Where the Amsterdam wall-clock → UTC helper lives (pure, unit-tested, e.g.
  `src/lib/validation.ts` or a small `src/lib/time.ts`).
- Migration as a Drizzle custom SQL migration.
