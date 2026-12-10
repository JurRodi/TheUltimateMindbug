# Admin hub

**Why:** admin controls (feature flags, seasons) cluttered the admin's Account page, and player management was a separate `/players` page. One place for all admin work; Account is only about your own profile.

**Approaches:** (A) move only flags + seasons to `/admin`, keep `/players`; (B, chosen) one hub incl. players. Layout: tabs as sub-routes (chosen) vs one long page. Tab style: underline tabs (chosen, mockup `admin-v1.html` B) vs pill tabs.

**Design:**
- `/admin` → redirects to `/admin/players`. Tabs: 👾 Players · 📅 Seasons · 🚩 Settings; gold underline on the active tab. Shared `/admin/+layout.server.ts` runs `requireAdmin`; every action also calls it.
- Players: today's `/players` page unchanged. `/players` 308-redirects to `/admin/players`; public `/players/[id]` stays.
- Seasons: list with UPCOMING / RUNNING / FINISHED chips; editable (latest, not started) seasons get date + Save + Delete; separate "Start a new season" card.
- Settings: feature flags.
- Nav: one admin-only "⚙️ Admin" item. Desktop sidebar: below Account. Mobile: in the Menu's Admin group.
- Games editing stays inline on `/games`.
