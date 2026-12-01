# Accurate `played_at` + Admin Edit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Store real play times for standard games, backfill safe past games, and let admins edit `played_at` on `/games`.

**Architecture:** Pure Amsterdam-time helpers in `src/lib/time.ts` (unit-tested) decide the timestamp; `/log` action uses them; a custom SQL Drizzle migration backfills; a new `setGamePlayedAt` query + `?/setPlayedAt` action power the admin edit. Elo already recomputes from `played_at` on every load.

**Tech Stack:** SvelteKit 2 / Svelte 5 runes, TypeScript, Drizzle (pglite in tests), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-01-game-played-at-design.md`

## Global Constraints

- Time zone for all wall-clock logic: `Europe/Amsterdam` (DST-aware). Storage stays UTC `timestamptz`.
- Slots: `noon` = 13:00, `afternoon` = 17:00 Amsterdam.
- Tournament games are never modified by this feature (log, backfill, edit).
- Backfill touches only: `tournament_id IS NULL` AND `played_at` exactly 00:00:00 UTC AND UTC date of `played_at` = UTC date of `created_at`.
- No commits unless the user asks (repo rule). Keep `pnpm check`, `pnpm lint`, `pnpm test` clean.
- Few code comments; only non-obvious why.

## Review Focus

- DST boundaries: 13:00 Amsterdam on a summer date → 11:00Z, on a winter date → 12:00Z. (Task 1 tests.)
- "Today" near midnight: at 23:30Z on Dec 1 it is Dec 2 in Amsterdam; logging with date Dec 2 must use `now()`, not require a slot. (Task 1 + Task 2.)
- Raw POST with a past date but no/invalid slot → 400, not midnight. (Task 2.)
- Admin edit on a tournament game id or nonexistent id via raw POST → 400, no write. (Task 4.)
- Backfill must not touch a backdated game (created on a later day) or a game whose `played_at` already has a non-midnight time. (Task 3.)

---

### Task 1: Amsterdam time helpers

**Files:**
- Create: `src/lib/time.ts`
- Test: `src/lib/time.test.ts`

**Interfaces:**
- Produces:
  - `export const TZ = 'Europe/Amsterdam'`
  - `export type Slot = 'noon' | 'afternoon'`
  - `export const SLOT_TIME: Record<Slot, string> = { noon: '13:00', afternoon: '17:00' }`
  - `amsterdamDate(at: Date): string` → `'YYYY-MM-DD'` in Amsterdam
  - `amsterdamParts(iso: string): { date: string; time: string }` → Amsterdam `'YYYY-MM-DD'`, `'HH:MM'`
  - `amsterdamToUtc(date: string, time: string): string | null` → ISO UTC, null on malformed (`date` must match `^\d{4}-\d{2}-\d{2}$`, `time` `^\d{2}:\d{2}$`, real date/time)
  - `resolveLogPlayedAt(date: string, slot: string | null, now: Date): string | null` → `now.toISOString()` if `date === amsterdamDate(now)`; else if `slot` is a valid `Slot` and `date < amsterdamDate(now)` → `amsterdamToUtc(date, SLOT_TIME[slot])`; else null (future date, bad slot, bad date).

- [ ] **Step 1: Write failing tests** in `src/lib/time.test.ts`:

```ts
expect(amsterdamToUtc('2026-07-15', '13:00')).toBe('2026-07-15T11:00:00.000Z');
expect(amsterdamToUtc('2026-12-01', '13:00')).toBe('2026-12-01T12:00:00.000Z');
expect(amsterdamToUtc('2026-12-01', '17:00')).toBe('2026-12-01T16:00:00.000Z');
expect(amsterdamToUtc('2026-13-01', '13:00')).toBeNull();
expect(amsterdamToUtc('2026-12-01', '25:00')).toBeNull();
expect(amsterdamToUtc('garbage', '13:00')).toBeNull();
expect(amsterdamDate(new Date('2026-12-01T23:30:00Z'))).toBe('2026-12-02');
expect(amsterdamParts('2026-07-15T11:00:00.000Z')).toEqual({ date: '2026-07-15', time: '13:00' });
const now = new Date('2026-12-01T23:30:00Z');
expect(resolveLogPlayedAt('2026-12-02', null, now)).toBe(now.toISOString());
expect(resolveLogPlayedAt('2026-11-30', 'afternoon', now)).toBe('2026-11-30T16:00:00.000Z');
expect(resolveLogPlayedAt('2026-11-30', null, now)).toBeNull();
expect(resolveLogPlayedAt('2026-11-30', 'evening', now)).toBeNull();
expect(resolveLogPlayedAt('2026-12-05', 'noon', now)).toBeNull();
```

- [ ] **Step 2:** `pnpm test src/lib/time.test.ts` → FAIL (module missing).
- [ ] **Step 3: Implement** `src/lib/time.ts`. Use `Intl.DateTimeFormat('en-CA', { timeZone: TZ, ... })` `formatToParts` for date/parts. For `amsterdamToUtc`: guess = `Date.UTC(y,m-1,d,h,mi)`; offset = (Amsterdam wall-clock of guess read as UTC) − guess; result = guess − offset; reject if round-tripping via `amsterdamParts` doesn't return the input (catches invalid dates/times).
- [ ] **Step 4:** `pnpm test src/lib/time.test.ts` → PASS.

---

### Task 2: Log form — real time today, slot when backdated

**Files:**
- Modify: `src/routes/log/+page.server.ts` (playedAt parsing)
- Modify: `src/routes/log/+page.svelte` (today + slot UI)

**Interfaces:**
- Consumes: `resolveLogPlayedAt`, `amsterdamDate`, `Slot` from Task 1.

- [ ] **Step 1: Server.** Replace `parseTimestamp(...)` line with `resolveLogPlayedAt(String(form.get('playedAt') ?? ''), form.get('slot') ? String(form.get('slot')) : null, new Date())`. On null → `fail(400, { error: 'Pick a valid date, and noon or afternoon for an earlier day' })`. Keep the rest (MVP call gets the resolved ISO). Remove the now-unused `parseTimestamp` import (keep the function; other callers/tests may use it — grep first).
- [ ] **Step 2: Client.** `today = amsterdamDate(new Date())`. Add `let slot = $state<Slot | ''>('')` (Segmented needs a non-null value; `''` = none selected). When `playedAt !== today`, render below the date a `Segmented` with options `[{v:'noon',l:'🍽 Noon · 13:00'},{v:'afternoon',l:'☀️ Afternoon · 17:00'}]` bound to `slot`, plus hidden `<input name="slot" value={slot}>`. `valid` additionally requires `playedAt === today || slot !== ''`.
- [ ] **Step 3: Verify.** `pnpm check` → 0/0. `pnpm dev`, log in as admin (see CLAUDE.md auth notes), log a game today → `/games` admin view shows current time; pick yesterday → Save disabled until a slot is chosen; save afternoon → shows 17:00. Raw POST with past date and no slot → 400.

---

### Task 3: Backfill migration

**Files:**
- Create: `drizzle/0007_<generated>.sql` via `pnpm drizzle-kit generate --custom --name backfill_played_at`
- Test: `src/lib/server/db/backfill.test.ts`

- [ ] **Step 1: Generate** the empty custom migration (updates `drizzle/meta/_journal.json`).
- [ ] **Step 2: Write SQL:**

```sql
UPDATE games SET played_at = created_at
WHERE tournament_id IS NULL
  AND played_at = date_trunc('day', played_at AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
  AND (played_at AT TIME ZONE 'UTC')::date = (created_at AT TIME ZONE 'UTC')::date;
```

- [ ] **Step 3: Write test.** `makeTestDb()` already applied the migration on an empty DB, so the test inserts rows then re-executes the file's SQL (`readFileSync` of the 0007 file, `db.execute(sql.raw(...))`). Insert via `db.insert(gamesTable)` with explicit `createdAt`:
  - A: `played_at 2026-11-01T00:00Z`, `created_at 2026-11-01T18:42Z` → becomes `18:42Z`.
  - B (backdated): `played_at 2026-11-01T00:00Z`, `created_at 2026-11-03T09:00Z` → unchanged.
  - C (has time): `played_at 2026-11-01T16:00Z`, `created_at 2026-11-01T18:00Z` → unchanged.
  - D (tournament game, midnight, same day) → unchanged (create a tournament row like existing tests do).
- [ ] **Step 4:** `pnpm test src/lib/server/db/backfill.test.ts` → PASS; full `pnpm test` → PASS.

---

### Task 4: Admin edit of `played_at` on `/games`

**Files:**
- Modify: `src/lib/server/db/queries.ts` (add query next to `deleteGame`)
- Test: `src/lib/server/db/queries.test.ts`
- Modify: `src/routes/games/+page.server.ts` (action)
- Modify: `src/routes/games/+page.svelte` (✏️ UI + time display)

**Interfaces:**
- Consumes: `amsterdamToUtc`, `amsterdamParts` from Task 1.
- Produces: `setGamePlayedAt(db: DB, id: number, playedAt: string): Promise<'ok' | 'tournament' | 'missing'>`

- [ ] **Step 1: Failing tests** in `queries.test.ts` `describe('games')`:
  - `setGamePlayedAt(db, id, '2026-01-05T12:00:00.000Z')` → `'ok'`, and `getGameHistory` returns that `playedAt`.
  - On a tournament game → `'tournament'`, `played_at` unchanged.
  - On id `9999` → `'missing'`.
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3: Implement** `setGamePlayedAt`, mirroring `deleteGame` (select `tournamentId`, guard, update with `isNull(games.tournamentId)` in the where).
- [ ] **Step 4:** run → PASS.
- [ ] **Step 5: Action** `setPlayedAt` in `/games/+page.server.ts`: `requireAdmin`; parse `id` (positive int), `date`, `time`; `amsterdamToUtc(date, time)` null → `fail(400, { error: 'Enter a valid date and time' })`; result `'tournament'` → same message as delete; `'missing'` → `fail(400, { error: 'Invalid game' })`; else `{ ok: true }`. Also add `time: amsterdamParts(g.playedAt).time` and `date: amsterdamParts(g.playedAt).date` to each row (admin-only use is fine; it's not sensitive).
- [ ] **Step 6: UI.** For `data.isAdmin && !g.tournament`, a `✏️ Edit` button beside Delete toggles an inline `<form method="POST" action="?/setPlayedAt" use:enhance>` with hidden `id`, `<input type="date" name="date">` and `<input type="time" name="time">` prefilled from `g.date`/`g.time`, Save + Cancel. After success, `invalidateAll` (default enhance does this) so the list re-sorts; close the editor. Show `form?.error` near it. Admins: pass `date={`${fullDate(g.playedAt)} · ${g.time}`}` to `GameTags`. Update the admin subtitle to "Delete a mistaken game or fix when it was played. Ratings recompute automatically."
- [ ] **Step 7: Verify.** `pnpm check`, `pnpm lint`, `pnpm test` all clean. In `pnpm dev` as admin: edit a game to an earlier time → moves down the list; tournament rows show no ✏️; non-admin sees no times/edit.

---

### Task 5: Docs

- [ ] Update `CLAUDE.md` Architecture bullet list with `src/lib/time.ts` (Amsterdam wall-clock helpers; log slot times 13:00/17:00) and note that `played_at` is real time for games logged today.
