# Free-floating board and widgets — design

Date: 2026-12-06
Status: draft, awaiting approval (builder check done; owner answered its questions)

## Intent

Pane's new tab today is a fixed stack: search bar on top, a centred shortcut grid below, and one
clock widget that can sit among the shortcuts. The owner wants it to feel like an iPad / macOS
home screen they arrange themselves:

- **Everything is free-floating.** The search bar, every shortcut, the clock and every widget can
  be dragged anywhere on the screen. There is no fixed search row and no shortcut block.
- **An invisible grid keeps it tidy.** The screen is divided into cells. A dropped item glides
  into the nearest cells, so a sloppy drop still lines up. The grid itself is never shown.
- **Pages like an iPad** when one screen is full.
- **A real widget set**, in the liquid glass Pane already has, inspired by the owner's
  references (macOS desktop widgets: analog clock, month calendar, "Monday 26 / No events today",
  a ChatGPT "Ask anything" box, a Dow Jones stock tile, a task list).
- Settings › Clock becomes **Settings › Widgets**: the clock is one widget among many.

The owner asked for "the world's best engine" and handed over every how-it-gets-built choice.
Quality bar: fully built end to end, well tested, polished UI.

## Goals

1. One free-form board that holds every movable item, snapping to an invisible cell grid.
2. Drop anywhere → item settles into the nearest free space that fits; nothing else moves.
3. Horizontal pages, iPad style.
4. Layout survives different screen and window sizes without being destroyed.
5. Eleven widget types (below), each in Small / Medium / Large where it makes sense, each with its
   own options, all in liquid glass.
6. Existing users' pages convert automatically and look the same on first load.
7. Automated tests for the engine, migration and every widget's logic; a real-browser check.

## Non-goals

- No backend, no Pane account, no server of any kind.
- No pixel-free overlap: items never overlap; everything is cell-aligned.
- No cross-device sync beyond what `chrome.storage.local` already does (none).
- Simple clock mode, Now Playing and the settings button keep their current behaviour and
  positions; they are not board items.
- No publishing work for Google OAuth verification (testing mode only).

## Anti-goals (failure even if it "works")

- Items reshuffling behind the user's back (pushing, compaction, reflow after a drop).
- A smaller window permanently rewriting the user's saved layout.
- Visible grid lines or clutter at rest.
- Widgets that silently need a server, or API keys / tokens leaking into exported backups.
- Janky drag or frame drops from too many liquid-glass filters.
- Losing anything on migration (a shortcut, the clock's style or place).

## Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| A | Own pure layout engine + dnd-kit for the drag | Most code of our own (a few hundred lines of layout logic), but every rule is ours, in one browser-free module, fully testable. dnd-kit (already a dependency) gives keyboard drag and screen-reader announcements. | **Chosen** (owner delegated the choice) |
| B | react-grid-layout / gridstack | Pushes items instead of "nearest free space", no pages, breakpoint sizing instead of centre anchoring; we'd fight its rules and styling; big dependency. | Rejected |
| C | Own engine + hand-written pointer drag | Same as A minus dnd-kit's keyboard/a11y support, which would need rebuilding. | Rejected |

## Decided behaviour

### The board and its grid

- The board fills the window above a bottom strip reserved for the page dots and clear of the
  settings button (bottom-right) and the Now Playing player (its chosen corner). Exact margins:
  builder's call.
- **Cell** = one shortcut tile's footprint: width from icon size (today's tile is
  `iconSize × 1.32`), height = icon + label; pitch adds the horizontal / vertical spacing settings.
  Columns and rows per page = how many whole cells fit in the board area.
- **Item footprint (span, in cells):**
  - shortcut: 1×1
  - the Add tile: 1×1 (kept as a movable item, owner can move it like any other)
  - search bar: `ceil(search.width / column pitch)` × 1, height unchanged (it is vertically
    centred in its row)
  - widgets: from their type and size. Default convention Small 2×2, Medium 4×2, Large 4×4;
    clock faces keep their own spans from `FACES` (e.g. Lock Screen 4×2, World 4×2).
- **Positions are centre-anchored.** Each page's anchor is its centre cell. An item's saved
  position is `{ page, dx, dy }`: its top-left cell's offset from the anchor. So a layout made on a
  big monitor stays centred on a laptop.

### Dragging and dropping

- Any item drags with the pointer (6 px activation, as today). While dragging, the item follows
  the pointer freely; a **faint ghost** shows the cells it will land in. No grid lines.
- On drop, the item snaps to the cells nearest the pointer-adjusted position. If those cells are
  occupied or cross the page edge, it goes to the **nearest free spot that fits** (distance from
  the intended top-left, in cells; ties broken deterministically, e.g. smaller dy then dx).
  **No other item moves.**
- If the page has no free spot that fits, the item goes to the next page (creating one if needed).
- Drag to the left/right screen edge and hold (~600 ms) → page flips, iPad style; keep dragging on
  the new page.
- Keyboard: focus an item, Space picks it up, arrows move the ghost a cell at a time (edge flips the
  page), Space/Enter drops, Escape cancels. Screen-reader announcements describe the target.
- Shortcut links must still open on click; a drag must never trigger navigation.
- Widgets resize with the existing corner grip / right-click Small · Medium · Large, generalised
  from today's clock. A resize that no longer fits stays anchored at its top-left and, if blocked,
  moves to the nearest free spot (same rule as a drop).

### Pages

- Horizontal pages with dots at the bottom centre (shown only when there are 2+ pages).
- Switch by: clicking a dot, horizontal trackpad swipe / shift+wheel, PageUp/PageDown, or edge-hold
  during a drag. Slide animation with the project's springs; respects reduced motion.
- Empty pages at the end are removed automatically. The page shown on load is page 1.

### Different window sizes (fitting)

- **The saved layout is authoritative; fitting never writes.** When the window is smaller than the
  saved layout needs, items that would fall outside the page are shown in the nearest free spot
  inside it (or on a following page if the page is full). Growing the window back restores the
  saved layout.
- Deterministic order: first place every item whose saved cells are inside the page and
  conflict-free; then place displaced items, in a stable order (saved reading order), each into its
  nearest free spot.
- When the user drops an item, only that item's saved position changes (to where it was shown).
  Displaced items keep their saved positions.

### Adding and removing

- New shortcut / widget: placed on the current page in the nearest free spot to the page centre,
  or exactly at the right-click point when added from the background menu ("Add Shortcut Here",
  "Add Widget Here").
- Removing an item frees its cells; nothing else moves. Undo (existing toast pattern) restores it
  to its old position (or nearest free if taken meanwhile).
- Hiding the search bar (existing toggle) removes it from the board but keeps its saved position.

### Settings changes

- **Shortcut Layout → Layout.** Removed: Columns, Visible rows, Alignment, Max width, Vertical
  offset. Kept: icon size, horizontal/vertical spacing, names, icon background, background opacity,
  corner radius, hover. Added: **Tidy Up** (repacks the current page around its centre, in reading
  order, as one undoable action) and **Reset Layout** (default arrangement, undoable).
- **Clock → Widgets.** Contents: a widget gallery (live previews; tap to add to the current page),
  clock mode (Widget / Simple) and the Simple-mode options exactly as today, Time (24-hour,
  seconds), weather units (°C/°F), and **Connections**: Google Calendar (client ID field, Connect /
  Disconnect, setup guide link) and Stocks (Yahoo Finance access: granted / grant).
- Each widget's own options open from its right-click menu, **Edit Widget…**, in a compact
  liquid-glass popover/dialog next to the widget.
- Background menu: Add Shortcut Here…, Add Widget Here… (opens the gallery anchored there),
  Change Wallpaper…, Simple Mode, Settings. Widget menu: sizes, Edit Widget…, Remove Widget.

### Migration (existing users and old backups)

On first load after the update (and when importing an older backup), convert the stack into board
positions on page 1 that look like today's layout: search bar centred on the top row, shortcuts in
rows of the old `grid.columns` centred below it, the clock inserted at its old `clock.index` in
reading order with its style and size. Existing clock settings become the first clock widget's
config. A clock that was hidden (`clock.visible: false`) is
not placed; its style and size become the defaults for the next clock added from the gallery
(builder-check answer, settled by Claude). Old grid keys are dropped after conversion. If the converted layout does not fit, the
fitting rule handles display; overflow beyond capacity goes to page 2.

## Widgets

All widgets: liquid-glass surface (the project's `.material` + `useLiquidGlass`), the board's
corner radius conventions, readable on light and dark wallpapers, loading / empty / error /
offline states, no layout jump while loading, `prefers-reduced-motion` respected. Network data is
cached in `chrome.storage.local` under non-exported keys and shown immediately on next load.

| # | Widget | Sizes | Behaviour |
|---|---|---|---|
| 1 | **Clock** | per face, as today | Existing 16 faces, sizes, world cities. Multiple clocks allowed, each with its own face. 24-hour/seconds stay global. |
| 2 | **Calendar** | S (month), M (month + today's events) | Month grid, today highlighted, locale-aware first weekday. With Google Calendar connected: dots on days with events; M lists today's events. |
| 3 | **Today** | S, M | "MONDAY / 26" style date. Connected: next events ("Up Next"), else "No events today" only when connected; unconnected shows a quiet date-only face. |
| 4 | **Tasks** | S, M, L | To-do list: add (Enter), check off, edit inline, delete, reorder by drag inside the widget, "clear completed". Stored in the widget's config (so it is in backups). |
| 5 | **Ask AI** | M, L | "Ask anything" field + provider picker: ChatGPT, Gemini, Claude, Perplexity, Grok, Copilot, DeepSeek. Enter opens the provider with the question pre-filled where the site supports a query parameter; otherwise copies the question, opens the site and toasts "Question copied — paste it". L adds a row of quick-launch provider buttons (in place of the camera/photo/voice buttons in the reference). Respects General › open in new tab. The builder must verify each provider's current URL pattern. |
| 6 | **Weather** | S, M, L | Open-Meteo (free, no key, CORS). City by search (Open-Meteo geocoding) or "Use my location" (browser geolocation). S: temp, condition icon, high/low; M: + next hours; L: + 5-day. °C/°F. Refresh ~30 min while visible. |
| 7 | **Stocks** | S, M | Yahoo Finance chart endpoint (unofficial, no key). Needs the optional host permission for that one origin, requested when the first Stocks widget is added. S: one symbol, price, change, intraday sparkline (green/red); M: up to 4 symbols. Symbol search. Default ^DJI. Refresh ~5 min while visible; market-closed state. Graceful error if the endpoint changes. |
| 8 | **Countdown** | S, M | Title + target date (optional time). Days left; "Today"; after the date, "N days ago". |
| 9 | **Focus timer** | S, M | Pomodoro: focus/break lengths (default 25/5), start/pause/reset/skip. State stored as an end timestamp so it survives reloads and stays in step across open tabs. At the end: chime + toast + tab title, only while a Pane tab is open (stated limit: no background service worker). |
| 10 | **Battery** | S | `navigator.getBattery()` ring, %, charging. Offered in the gallery only where the API reports a battery. |
| 11 | **Music** | S, M | Added by the owner mid-build. The Now Playing player as a board widget that **never hides**: while a tab plays it shows artwork, title, artist, transport and progress (same data and controls as the floating player); when nothing plays it keeps its place and shows an idle face — the last track played (dimmed, "Not Playing", click reopens its tab or URL) or, before anything has played, "Not Playing". Without media access it shows an "Allow Access" button. The floating player keeps its current behaviour. |

**Google Calendar connection (no backend).** `chrome.identity.launchWebAuthFlow` with the owner's
own OAuth client (type "Web application", redirect `https://<extension-id>.chromiumapp.org/`),
implicit token flow, scope `calendar.readonly`. Silent refresh with `interactive: false` +
`prompt=none`; on failure, show "Reconnect". Token kept in `chrome.storage.session` (never
exported); client ID kept in local storage apart from settings (like the online-wallpaper keys).
Manifest gains the `identity` permission and a fixed `key` so the extension ID — and thus the
redirect URI — never changes. Events from all calendars the user has selected in Google Calendar.
**Extension ID change (owner's decision).** Pane is installed with "Load unpacked", so adding the
`key` gives it a new ID once and Chrome starts it empty. Accepted path: before loading the new
build, the owner exports a backup with images (Settings › Advanced); after loading it, imports it.
Import already runs the layout migration. The plan must include this step, keep old-backup import
working, and mention it in the README.

**Real Calendar test (owner's decision).** When the Calendar work is ready, Claude hands the owner
the setup guide and the exact redirect URI; the owner creates the OAuth client and pastes the ID;
Claude then tests connect, events, dots, silent refresh and Reconnect in the owner's Chrome.

A short setup guide (Cloud project → enable Calendar API → consent screen in Testing with the
owner as test user → OAuth client → paste ID) ships in the repo and is linked from Settings.

## Constraints

- Chrome MV3 extension, React 19 + TypeScript + Vite, Zustand stores, Motion, dnd-kit, Tailwind 4,
  `lucide-react`. Follow existing structure (`src/features/<area>`, `src/state`, `src/ui`) and the
  owner's code rules: simplest correct solution, no speculative abstraction, comments only where
  non-obvious.
- Persistence goes through `src/state/persistence.ts` (debounced, cross-tab). New persisted keys
  need sanitizers, cross-tab sync and backup export/import.
- Liquid glass is per-element SVG filtering; many widgets on screen must still drag at 60 fps.
  Measure; degrade (e.g. pause lens refraction during drag) if needed.
- Permissions: `optional_host_permissions` already covers http/https, so the Yahoo origin can be
  requested at runtime. New required permissions: `identity` only (plus `geolocation` if the
  builder finds the in-page prompt unusable in an extension page).
- Machine limits (owner's rules): heavy commands serialized via the project's lock, at most 2 test
  workers.

## Testing

- Add **Vitest** (dev dependency only). Unit tests for: the layout engine (snap, nearest free spot,
  page overflow, fitting never writing, determinism, resize, tidy-up), migration (shapes of old
  data → expected board), sanitizers, calendar maths, countdown, timer state machine, AI URL
  builder, weather and stock response parsing (fixtures), calendar event parsing.
- `npm run build` (typecheck) stays green.
- Real-browser check in the owner's Chrome (Claude in Chrome): drag/snap, pages, edge flip,
  keyboard move, window resize, each widget's states, light/dark wallpapers.

## Left to the builder

Exact margins and cell maths, the tie-break rule, module boundaries (suggested:
`src/features/board/` for engine + board UI, `src/state/widgets.ts` and `src/state/layout.ts` for
data, `src/features/widgets/<type>/` per widget, one registry describing each type's name, sizes,
spans, defaults, sanitizer, component and options form), animation details, icons, copy, the
popover vs dialog choice for widget options, cache keys and refresh timings.
