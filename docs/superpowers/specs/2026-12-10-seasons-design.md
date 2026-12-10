# Seasons + Hall of Fame — design

## Intent

Keep the competition fresh and give Season 1 a proper champion. From
**1 Jan 2027 (Europe/Amsterdam)** Season 2 starts: everyone is back to 1000 Elo.
No data is removed — a season is a window over the existing games, so all-time
and previous-season stats stay browsable. Seasons should be repeatable (yearly
or any cadence) without code changes.

## Goals

- Seasons defined in the database, managed by admins in the app.
- Every stats view (board, player page, team page, account) defaults to the
  **current season**, with a switch to any previous season or **All time**.
- Elo restarts at 1000 per season (recomputed from that season's games only).
- A **Hall of Fame** page: per season, the player podium + top 3 teams.
- A **non-dismissable banner on every page** announcing the upcoming season,
  then celebrating the champion in the first week of the new one.

## Non-goals

- No per-format champions (mockup option B) — maybe later.
- Tournament and MVP pages themselves are not season-filtered.
- No data migration or deletion of games.
- No soft resets / rating carry-over between seasons — hard reset to 1000.

## Anti-goals

- Season stats that silently disagree between board, player page and Hall of
  Fame (all must use the same window + the same pure functions).
- A banner that can be dismissed (explicitly not wanted).
- Prominent season chrome on the board — the season lives in a side card only.

## Approaches considered (definition of seasons)

1. **Code list** (`src/lib/seasons.ts`) — zero DB work, new season = deploy.
2. **`seasons` DB table + admin form** — sustainable, no deploy needed. ← **chosen**
   by the user: cleaner and worth the extra work.
3. `app_settings` key — rejected: option 2 without the guarantees.

Hall of Fame layout: A (Total Elo podium), B (per-format champions), C (podium
+ top teams). **C chosen.**

## Data model

New table `seasons` (Drizzle migration `0008_*`):

| column      | type                     | notes                                   |
|-------------|--------------------------|-----------------------------------------|
| `id`        | serial PK                |                                         |
| `number`    | integer, unique, not null| displayed as "Season {number}"          |
| `starts_at` | timestamptz, unique, not null | Amsterdam 00:00 of the chosen date, stored UTC |
| `created_at`| timestamptz default now()|                                         |

- A season runs from its `starts_at` up to (excluding) the next season's
  `starts_at`; the latest season is open-ended. No `ends_at` column — seasons are
  contiguous by construction, so overlaps are impossible.
- `number` is assigned server-side as `max(number)+1` on create, ordered by
  `starts_at` (a new season must start after the latest existing one).
- Migration seeds: **Season 1 = 2026-08-01 00:00 Amsterdam**, **Season 2 =
  2027-01-01 00:00 Amsterdam**. (First recorded game is Aug 2026.)
- Games before the first season's start belong to no season (only All time).
- Games are assigned to a season purely by `played_at`; backdated games land in
  the season of their date. Unplayed tournament matches (`played_at` null) are
  already excluded everywhere.

## Pure logic (`src/lib/seasons.ts`, unit-tested)

- `type SeasonDef = { id; number; startsAt: string }`
- `seasonWindows(defs)` → each with `{ number, from, to | null }`.
- `currentSeason(defs, now)` → the season whose window contains `now`, or null.
- `upcomingSeason(defs, now)` → the earliest season with `startsAt > now`, or null.
- `gamesInSeason(games, window)` → filter by `playedAt` in `[from, to)`.
- `seasonChampion` / `seasonPodium(games, players)` → top 3 by **Total** Elo,
  computed with `computeTrack` over the season's games, **min. 10 games in that
  season** to qualify, active and inactive players both eligible (it's history).
- `seasonTopTeams(games)` → `teamStats` over the season's games, top 3 by the
  existing win% ranking, **min. 5 games together**.
- Selection parsing: `parseSeasonParam(raw, defs, now)` → `number | 'all'`;
  `current`/missing/unknown/not-yet-started → current season; no current
  season → `'all'`.
- **One leader definition** (builder-check call): `seasonLeader` = podium #1.
  Used by the Season side card, the banner ("X leads", "X is the champion") and
  the Hall of Fame centre tile. Rule: Total Elo, min. 10 games in the season,
  active and inactive players. While nobody in a running season has 10 games,
  it falls back to the top Total Elo with no minimum (same rule as the Hall of
  Fame footnote case). A finished season with nobody qualifying has no
  champion. The board **list** keeps its own ranking (selected format + sort,
  active players), as it does today. It's a table, not a title.

The existing `DateRange` (`all|week|month`) is **removed**: `allPlayerStats`,
`playerStats` and `teamStats` take a games list already filtered to the season
(or the full list for All time) instead of a `range`. The "This week" side card
keeps its own fixed last-7-days logic (`weekSummary`) and is unaffected, but
operates on the current season's track.

## Season selection everywhere

Query param `?season=<number>|all`, default = current season.

- **Board (`/`)**: the **Range control is removed**; a Season segmented control
  takes its slot, same style as the other controls (`Season 2 · Season 1 ·
  All time`, newest first). Ratings, stats, podium, list, team view, MVP counts
  (by game `played_at`) and tournament titles (by `finished_at`, fallback
  `created_at`) all use the selected season. The sticky `mb_board` cookie stores
  `view|format|season|sort`. The season slot stores **`current`** when the
  default is selected, so everyone follows a rollover to the new season. It
  stores the number only when a non-current season or `all` was picked
  explicitly; that choice survives the rollover. An old cookie with a range value
  in that slot falls back to `current`.
- The Season control (everywhere) lists only seasons that have **started**,
  newest first, plus All time. Before 1 Jan it shows `Season 1 · All time`;
  `?season=2` before its start falls back to the current season.
- **Player page (`/players/[id]`)**: same Season control at the top. Stats,
  rating chart, rank and recent games follow the selected season. Season titles
  appear as trophy chips under the name (`🏆 S1 Champion`) regardless of the
  selected season. A player with no games in the season sees an empty state,
  not a 404.
- **Team page (`/teams/[id]`)**: same control; record, net series, streak, rank
  and history scoped to the season. A team that exists but has no games in the
  selected season shows an empty state (only 404 if it never played at all).
- **Account (`/account`)**: same control for the rating/rank/stats block.
- Detail pages follow the URL only (no cookie); links from the board carry the
  board's current `season` param so the context is preserved.
- Players with no games in the selected season are hidden from that season's
  board (as unrated players are today).
- **Rank on player/account/team pages** uses the board's rules for that season,
  so they match the board: players = active, Total track, no minimum; teams =
  `teamStats` ranking with its existing `MIN_RANKED_GAMES`. The Hall of Fame
  thresholds (10 / 5) only decide honours, not page ranks.

## Board side card: Season

Replaces the gold **Champion/Leader** card. Dark info-card style with a gold
border (`.info` + gold edge), not the gold gradient.

- Heading: big **"Season N"** only (no small label above it).
- Current season rows: `started` (date), `games played`, `leader` (emoji + name).
- Finished season: a small **FINISHED** chip, top-right, **gold outline**
  style (transparent bg, 1px `--gold` border, `--gold-2` text); rows `ran`
  (e.g. "Aug – Dec 2026"), `games played`, `champion 🏆 name`.
- All time: heading "All time", rows `since` (first game month), `games played`,
  `leader`.
- Footer link **Hall of Fame →**. Collapses to a pill on mobile like the other
  aside cards.
- The previous season's champion is **not** shown on this card.

## Hall of Fame page (`/hall-of-fame`)

- Nav link `🏛️ Hall of Fame`, public.
- One card per season, newest first (upcoming seasons not shown).
- Card header: "Season N", date span, chip: teal **IN PROGRESS** for the
  current season, gold-outline **FINISHED** for past ones.
- Player podium (reuse/adapt `Podium.svelte`): 2nd · 1st · 3rd; centre tile
  labelled "Leader" (running) or "🏆 Champion" (finished); each shows emoji,
  name, season Elo, W–L record; links to the player page with that season.
- If fewer than 3 qualify (min. 10 games): show those who qualify; for a running
  season with none qualifying, show the current top 3 with a footnote
  "Players need 10 games to qualify".
- "Top teams" list under the podium: medal, avatar cluster, names, win%, W–L;
  links to the team page with that season. Hidden if no team qualifies.
- **Admin section** (admins only, bottom of the page): list seasons with start
  dates; "Start new season" form with a date picker (must be after the latest
  season's start, today or future); edit the start date of, or delete, **only the
  latest season, and only if it has not started yet**. This keeps numbers in order
  and contiguous. Started seasons are read-only (editing them would rewrite
  history).

## Banner (every page, not dismissable)

Rendered in `+layout.svelte` above page content (next to the push banner), data
from `+layout.server.ts`. No close button.

- **Announcement** — while an upcoming season exists: gold gradient,
  "⏳ **Season N starts {d MMMM}.** Ratings reset to 1000 — {emoji name} leads
  Season N-1." + countdown chip ("21 days" / "tomorrow") + button
  **Hall of Fame**. Leader clause omitted if no current-season leader.
- **Celebration** — during the first 7 days of the current season, when a
  previous season exists: pink gradient, "🏆 **Season N is live!** {emoji name} is
  the Season N-1 champion." + **Hall of Fame** button. If no one qualified,
  "Season N is live! Ratings are back to 1000."
- Otherwise no banner. Announcement wins if both would apply.

## Constraints

- Amsterdam wall-clock ↔ UTC via `src/lib/time.ts` for season starts and the
  banner day maths.
- Keep `pnpm check`, `pnpm lint`, `pnpm test` clean; season logic is pure and
  tested (window boundaries, game exactly at `starts_at`, DST, no seasons,
  qualifying thresholds, banner state machine).
- Ratings are computed in-request from all games (as today); seasons just
  filter first. Load cost per request roughly unchanged.
- Prod migration runs via `migrate.js` in `vercel-build`; the seed rows ship in
  the migration so Season 2 exists in prod on deploy.

## Left to the builder

- Exact component split (e.g. `SeasonControl.svelte`, `SeasonBanner.svelte`,
  `SeasonCard.svelte`), copy tweaks, mobile layout of the control.
- Where the season list is loaded (layout load is fine; it's tiny).

Mockups: `.superpowers/brainstorm/94758-1796899650/content/seasons-v7.html`
(final iteration; chip colour = Gold outline).

## Addendum: Hall of Fame "All time" section

Cream card above the season cards (mockup `alltime-v2.html`, option C cream), followed by a "Seasons" label.
- Podium: all-time Elo over all games (same 10-game rule, provisional fallback), centre tile "Leader"; each tile shows the player's season titles (🏆 per title) or "—".
- Record tiles (2 rows of 4). Row 1: Most titles (finished seasons only; "After Season 1" until there is one), Best win rate (min 10 games; tie → more games), Highest Elo ever (peak on the all-time track; first to reach it wins ties), Longest win streak (tie → fewer games). Row 2: Biggest rivalry (pair most often on opposite sides, head-to-head leader first; tie → closest score), Most wins, Most games, Longest losing streak.
- Top teams list under the records, same as on season cards (top 3 by win %, min 5 games).
- Logic: `allTimeRecords(games, champions)` in `src/lib/season/honours.ts`.
