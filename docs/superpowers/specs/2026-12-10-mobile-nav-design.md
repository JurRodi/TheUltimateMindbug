# Mobile nav: Board · Log · Menu

**Why:** the mobile bottom bar has grown to 6–8 items and no longer fits cleanly.

**Design (mockups `mobile-menu-v1.html` option A, `log-button-v1.html` option 4 with 3's outline):**
- Mobile bar (<820px): 📊 Board · Log · ☰ Menu.
  - Log is a normal tab. Its icon is a small gold-**outlined** circle with a gold ＋; when active the tab gets the usual gold background and the circle turns dark ink.
  - Menu lights up gold when the current page lives in the menu (incl. Account / Sign in).
- Menu = bottom sheet (dark, gold top border, grab handle) above the bar with a scrim:
  - Account card on top (creature avatar, name, "Account"); logged out → "🔑 Sign in".
  - List: Hall of Fame, Games, Tournaments, MVP (flag), then an "Admin" group: Admin (the `/admin` hub).
  - Active row highlighted gold. Closes on navigation, scrim tap, Escape.
- Desktop sidebar unchanged.

**Approaches considered:** 5-slot bar (Board, HoF, Log, Games, Menu) — rejected by user for something simpler; raised centre Log button — rejected, a normal tab is calmer.

**Builder calls:** no swipe-to-close (tap outside/Escape suffice); which links go in the bar is declared in `src/lib/nav.ts`.
