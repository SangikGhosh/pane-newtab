# Free-floating Board and Widgets Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Pane's fixed search-row + shortcut-grid stack with one free-floating, paged board that snaps every item (search bar, shortcuts, Add tile, widgets) to an invisible grid, and ship eleven liquid-glass widgets.

**Architecture:** A pure, browser-free layout engine (`src/features/board/layout.ts`) owns every placement rule (centre-anchored positions, snap, nearest free spot, pages, fitting that never writes). Two new persisted stores (`widgets`, `layout`) sit beside `settings` and `shortcuts`, migrated from today's data on first load. The board UI renders pages with CSS grid and uses dnd-kit only for the drag itself; each widget type is a pure definition (sizes, spans, defaults, sanitizer) plus a React component and options form.

**Tech Stack:** Chrome MV3, React 19, TypeScript 7, Vite 8, Zustand 5, Motion 15, dnd-kit core 6, Tailwind 4, lucide-react; new dev dependency Vitest.

**Spec:** `docs/superpowers/specs/2026-12-06-free-board-and-widgets-design.md` — read it before any task.

## Global Constraints

- No backend, no server, no account. Network only to: Open-Meteo, Yahoo Finance (`https://query1.finance.yahoo.com/*`, optional permission requested at runtime), Google OAuth + Calendar API, and the AI provider sites the user opens.
- API keys, OAuth client ID and tokens are never in `settings`, `widgets`, `layout` or any exported backup. Client ID: `chrome.storage.local` key `gcal`; token: `chrome.storage.session`. Network caches: `chrome.storage.local` keys prefixed `cache:`.
- Items never overlap; everything is cell-aligned. A drop moves only the dropped item. Fitting to a smaller window never writes to the saved layout.
- Positions are `{ page, dx, dy }`: the item's top-left cell offset from its page's anchor cell `(floor(cols/2), floor(rows/2))`.
- Spans: shortcut 1×1, Add tile 1×1, search bar `ceil((search.width + gapX) / pitchX)` × 1 clamped to `cols`, widgets Small 2×2 / Medium 4×2 / Large 4×4 unless their definition says otherwise; clock faces use `FACES` spans via `faceSpan`. Any span wider/taller than the page is clamped to it.
- Owner's code rules: simplest correct solution, follow existing structure and naming, no speculative abstraction, comments only for non-obvious logic.
- **Commits:** the owner approved one local commit per task on branch `feat/free-board-widgets` (never on `main`, never pushed). Each task's "Checkpoint" step = tests + build green, then commit. Conventional Commits, imperative, 10–25 words, ending with the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Heavy commands: `flock ~/.claude/tools/heavy.lock nice -n 10 <cmd>`; Vitest with at most 2 workers; don't start heavy work with < 3000 MB free RAM. npm lives at `~/.nvm/versions/node/v25.3.0/bin` (prefix `PATH`).
- Respect `prefers-reduced-motion` (existing `MotionProvider`) and the existing liquid-glass toggles (`useLiquidGlass`, `useLiquidEnabled`).

## Review Focus

1. **Window narrower/shorter than an item** (Large widget or wide search bar on a 3-column window): item is clamped to the page and still shown; no infinite loop, nothing lost. → Task 1 test `clamps spans wider than the page`.
2. **Typing inside an item** (search bar, Ask AI, Tasks, widget option fields): pointer-down in a text field never starts a drag, and Space/Enter in a text field never picks the item up. → Task 6 test `drag activators ignore editable targets`.
3. **Corrupt or stale stored data** (positions for deleted ids, NaN/strings, unknown widget types, a second tab writing mid-session): sanitized away, page renders. → Task 3 tests `sanitizeLayout drops bad entries`, `sanitizeWidgets drops unknown types`.
4. **Offline / API changed / malformed JSON** for weather, stocks, calendar: cached data or a quiet error state, never a crash or a tight retry loop. → parse tests in Tasks 13–15 (`returns null for malformed payload`) and Task 12 `useRemote backs off after failure`.
5. **More items than fit**: adding to a full page goes to the next page; removing the last item of the last page removes that page and the current page index clamps. → Task 1 tests `overflows to the next page`, `pageCount ignores trailing empty pages`; Task 5 test `clampPage`.

---

### Task 1: Vitest and the pure layout engine

**Files:**
- Modify: `package.json` (devDependency `vitest`, script `"test": "vitest run"`)
- Modify: `vite.config.ts` (add `/// <reference types="vitest/config" />`, `test: { environment: 'node', maxWorkers: 2, include: ['src/**/*.test.ts'] }`)
- Create: `src/features/board/layout.ts`
- Test: `src/features/board/layout.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface PageGrid { cols: number; rows: number }
  export interface Placement { page: number; dx: number; dy: number }
  export interface Span { w: number; h: number }
  export interface BoardItem { id: string; span: Span; saved?: Placement }
  export interface Placed { id: string; page: number; x: number; y: number; w: number; h: number }
  export function anchor(grid: PageGrid): { x: number; y: number }
  export function toPlacement(page: number, x: number, y: number, grid: PageGrid): Placement
  export function clampSpan(span: Span, grid: PageGrid): Span
  /** Deterministic display layout; never mutates input. Items without `saved` are placed last, nearest page 0's anchor. */
  export function resolveLayout(items: BoardItem[], grid: PageGrid): Placed[]
  /** Where an item lands when dropped with its top-left at (x, y) on `page`; `others` excludes the item. */
  export function dropAt(others: Placed[], span: Span, page: number, x: number, y: number, grid: PageGrid): Omit<Placed, 'id'>
  /** A new item's spot: nearest free to `near` (default: page anchor) on `page`, else following pages. */
  export function placeNew(others: Placed[], span: Span, page: number, grid: PageGrid, near?: { x: number; y: number }): { page: number; x: number; y: number }
  /** Repacks one page around its anchor in reading order; returns new top-left cells by id. */
  export function tidyPage(placed: Placed[], page: number, grid: PageGrid): Map<string, { x: number; y: number }>
  export function pageCount(placed: Placed[]): number   // max(page)+1, minimum 1
  ```

- [ ] **Step 1: Install Vitest and wire the config**

Run: `PATH=~/.nvm/versions/node/v25.3.0/bin:$PATH flock ~/.claude/tools/heavy.lock nice -n 10 npm i -D vitest`
Expected: `vitest` in devDependencies; `npm test` prints "No test files found".

- [ ] **Step 2: Write the failing tests** in `layout.test.ts` (grid `{ cols: 10, rows: 6 }` unless stated; anchor `(5, 3)`):
  - `anchor centres the page`: `anchor({cols:10,rows:6})` → `{x:5,y:3}`; `anchor({cols:7,rows:5})` → `{x:3,y:2}`.
  - `saved positions are centre-anchored`: item saved `{page:0,dx:-2,dy:1}` 1×1 resolves at `x:3,y:4`; same item with grid `{cols:14,rows:8}` resolves at `x:5,y:5`.
  - `resolveLayout keeps conflict-free saved items in place`.
  - `displaced items go to the nearest free spot`: two 1×1 items saved on the same cell → second (later in input order) lands at distance 1, `y` ties broken by smaller `y` then smaller `x`.
  - `items off the page are fitted, not saved`: item saved `dx:6` on `{cols:10}` is shown inside the page; the input object is unchanged (deep-equal to a copy taken before).
  - `clamps spans wider than the page`: 4×4 item on `{cols:3,rows:3}` → `w:3,h:3`; no throw.
  - `overflows to the next page`: fill page 0 of `{cols:2,rows:2}` with four 1×1 items, add a fifth → `page:1`.
  - `dropAt snaps to the requested cell when free`, `dropAt moves to the nearest free spot when blocked`, `dropAt never moves others` (returned `others` reference/content unchanged).
  - `placeNew prefers the anchor`, `placeNew honours near`.
  - `tidyPage packs reading order around the anchor` (three 1×1 items scattered → contiguous row centred on anchor).
  - `pageCount ignores trailing empty pages`: placed only on page 0 and 2 → 3; empty list → 1.
  - `is deterministic`: same input twice → deep-equal output.

- [ ] **Step 3: Run the tests to verify they fail**

Run: `PATH=~/.nvm/versions/node/v25.3.0/bin:$PATH npm test`
Expected: FAIL — module `./layout` exports missing.

- [ ] **Step 4: Implement `layout.ts`**

Occupancy is a `Set<string>` of `page:x:y`. Nearest free spot: scan all top-left cells of the page where the clamped span fits, score `(x - tx)² + (y - ty)²`, tie → smaller `y`, then smaller `x`; if none fits on the page, try page+1, page+2… (always terminates because an empty page always fits a clamped span). `resolveLayout` order (spec "Different window sizes"):
```
pass 1: for items with saved, in input order: cells = anchor + (dx,dy), clamped span;
        if fully inside the page and free → occupy, emit.
pass 2: remaining items with saved, in saved reading order (page, dy, dx): nearest free to their
        clamped-into-page target on their saved page (overflow to next pages).
pass 3: items without saved, in input order: placeNew on page 0.
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `PATH=~/.nvm/versions/node/v25.3.0/bin:$PATH npm test`
Expected: PASS, all layout tests.

- [ ] **Step 6: Checkpoint** — `npm run build` succeeds. Commit.

---

### Task 2: Board geometry

**Files:**
- Create: `src/features/board/geometry.ts`
- Test: `src/features/board/geometry.test.ts`

**Interfaces:**
- Consumes: `PageGrid`, `Span` (Task 1); `Settings` from `src/state/settings.ts`.
- Produces:
  ```ts
  export interface Metrics { cellW: number; cellH: number; gapX: number; gapY: number; pitchX: number; pitchY: number }
  export function boardMetrics(grid: Settings['grid']): Metrics
  export const BOARD_MARGIN: { top: number; side: number; bottom: number }   // bottom clears page dots + settings button
  export function pageGrid(viewport: { width: number; height: number }, m: Metrics): PageGrid   // min 1×1
  export function searchSpan(search: Settings['search'], m: Metrics, grid: PageGrid): Span
  /** Pointer-adjusted top-left cell for a dragged item's rect, relative to the page origin. */
  export function cellAt(left: number, top: number, m: Metrics): { x: number; y: number }
  ```

- [ ] **Step 1: Write the failing tests**: `cellW` = `iconSize * 1.32`; `cellH` = `iconSize + 8 + labelSize * 1.35` when `showLabels`, `iconSize` when not; `pitchX = cellW + gapX`; `pageGrid({width:1440,height:900}, boardMetrics(DEFAULT_SETTINGS.grid))` gives whole cells after margins; `pageGrid` of a 200×150 viewport → at least `{cols:1,rows:1}`; `searchSpan` for width 560 with default metrics = `ceil((560+28)/pitchX)`, clamped to `cols`; `cellAt` rounds to the nearest cell.
- [ ] **Step 2: Run to verify FAIL** (`npm test`, missing module).
- [ ] **Step 3: Implement** with values above; `BOARD_MARGIN = { top: 24, side: 24, bottom: 72 }` (builder may tune visually in Task 16, then update tests).
- [ ] **Step 4: Run to verify PASS.**
- [ ] **Step 5: Checkpoint** — tests + build green.

---

### Task 3: Widget definitions, widgets store, layout store

**Files:**
- Create: `src/features/widgets/defs.ts` (pure: no React)
- Create: `src/state/widgets.ts`
- Create: `src/state/layout.ts`
- Modify: `src/state/settings.ts` — remove `grid.columns`, `grid.rows`, `grid.align`, `grid.offsetY`, `grid.maxWidth`, `clock.visible`, `clock.index` (+ their `LIMITS`/`ENUMS`); keep `clock.style`/`clock.size` as "defaults for the next clock added"; add `widgets: { units: 'c' | 'f' }` section (default from locale: `'f'` for `en-US`, else `'c'`).
- Test: `src/features/widgets/defs.test.ts`, `src/state/layout.test.ts`

**Interfaces:**
- Consumes: `Placement` (Task 1); `ClockStyle`, `ClockSize` (settings).
- Produces:
  ```ts
  // defs.ts
  export type WidgetType = 'clock' | 'calendar' | 'today' | 'tasks' | 'ask' | 'weather' | 'stocks' | 'countdown' | 'focus' | 'battery'
  export type WidgetSize = ClockSize   // 'small' | 'medium' | 'large'
  export type AskProvider = 'chatgpt' | 'gemini' | 'claude' | 'perplexity' | 'grok' | 'copilot' | 'deepseek'   // defined here so defs stay dependency-free; Task 11 imports it
  export interface WidgetConfigs {
    clock: { style: ClockStyle }
    calendar: Record<string, never>
    today: Record<string, never>
    tasks: { title: string; items: { id: string; text: string; done: boolean }[] }
    ask: { provider: AskProvider }
    weather: { place: { name: string; lat: number; lon: number } | null }
    stocks: { symbols: string[] }             // default ['^DJI'], max 4
    countdown: { title: string; date: string; time: string }   // ISO yyyy-mm-dd, 'HH:MM' or ''
    focus: { focusMin: number; breakMin: number; phase: 'focus' | 'break'; endsAt: number | null; remainingMs: number }
    battery: Record<string, never>
  }
  export type Widget = { [T in WidgetType]: { id: string; type: T; size: WidgetSize; config: WidgetConfigs[T] } }[WidgetType]
  export interface WidgetDef<T extends WidgetType> {
    name: string
    sizes: readonly WidgetSize[]                 // first is the default
    span(size: WidgetSize, config: WidgetConfigs[T], cols: number): Span
    defaults(settings: Settings): WidgetConfigs[T]
    sanitize(value: unknown, settings: Settings): WidgetConfigs[T]
  }
  export const WIDGET_DEFS: { [T in WidgetType]: WidgetDef<T> }
  export function widgetSpan(w: Widget, cols: number): Span
  // widgets.ts
  export const useWidgets: UseBoundStore<{ widgets: Widget[]; add(w: Widget): void; update(id: string, patch: Partial<Pick<Widget,'size'>> & { config?: object }): void; remove(id: string): { widget: Widget; index: number } | null; restore(w: Widget, index: number): void }>
  export function sanitizeWidgets(input: unknown, settings: Settings): Widget[]
  export function newWidget<T extends WidgetType>(type: T, settings: Settings): Widget
  // layout.ts
  export const SEARCH_ID = 'search', ADD_ID = 'add'
  export const useLayout: UseBoundStore<{ positions: Record<string, Placement>; set(id: string, p: Placement): void; setMany(p: Record<string, Placement>): void; remove(id: string): void }>
  export function sanitizeLayout(input: unknown, knownIds: Set<string>): Record<string, Placement>
  ```
  Sizes per type (spec table): clock — from `faceSizes(style, cols)`, spans from `faceSpan`; calendar S,M; today S,M; tasks S,M,L; ask M,L; weather S,M,L; stocks S,M; countdown S,M; focus S,M; battery S. (`music` S,M is added in Task 16.)

- [ ] **Step 1: Write the failing tests**
  - `every type has a default size in its sizes`, `defaults pass their own sanitizer` (sanitize(defaults) deep-equals defaults) for all ten types.
  - `sanitizeWidgets drops unknown types`, `…dedupes ids`, `…replaces a size the type lacks with its default`, `stocks keeps at most 4 symbols`, `tasks drops items without text`, `focus clamps minutes to 1–120`.
  - `sanitizeLayout drops bad entries`: non-integer / NaN / string `dx`, negative `page`, ids not in `knownIds` → dropped; valid kept.
- [ ] **Step 2: Run to verify FAIL.**
- [ ] **Step 3: Implement** the three modules and the settings edits; fix every compile error the removed settings keys cause by deleting the dependent UI controls (their replacements arrive in Tasks 5 and 8). `ClockCell`/`ClockTile` stay compiling by reading style/size from a widget prop (Task 7 finishes the port).
- [ ] **Step 4: Run to verify PASS**; `npm run build` green.
- [ ] **Step 5: Checkpoint.**

---

### Task 4: Migration, persistence and backups

**Files:**
- Create: `src/state/migrate.ts`
- Modify: `src/state/persistence.ts` (KEYS += `'widgets', 'layout'`; `read`/`apply`; hydrate runs migration when stored `layout` is undefined; garbage-collect layout ids not in shortcuts ∪ widgets ∪ {search, add} at hydrate)
- Modify: `src/features/config/backup.ts` (export `widgets`, `layout`; import: if `layout` missing → migrate from the backup's raw settings + shortcuts)
- Modify: `README.md` (Install: one-time "export backup with images → load new build → import" note, linked from Task 15)
- Test: `src/state/migrate.test.ts`

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces:
  ```ts
  /** `rawSettings` is the stored, unsanitised object (old grid/clock keys still present). */
  export function migrateToBoard(rawSettings: unknown, shortcuts: Shortcut[], settings: Settings): { widgets: Widget[]; positions: Record<string, Placement> }
  ```
  Algorithm: lay out on a virtual page wide enough for `columns = raw grid.columns ?? 6`. Row 0: search bar (if `search.visible`) centred. Below it, non-dense row flow of width `columns`: shortcuts in order, the clock (if `raw clock.visible`) inserted at `raw clock.index` with `faceSpan(style, size, columns)`, then the Add tile. Convert each top-left to `{page:0, dx, dy}` so the whole block is centred on the anchor (vertical centre of the block = anchor row, matching today's centred stack). Hidden clock → no widget; its `style`/`size` already stay in `settings.clock`.

- [ ] **Step 1: Write the failing tests**
  - `fresh defaults`: 6 seeded shortcuts, no clock → search row on top centred (`dx = -floor(span/2)`), 6 shortcuts on the next row starting `dx:-3`, Add tile on the row after; no widgets.
  - `clock at index 2 keeps style and size`: raw `clock:{visible:true,index:2,style:'world',size:'medium'}` → one clock widget `config.style:'world'`, `size:'medium'`, positioned after 2 shortcuts in flow, shortcuts wrap around its 4×2 span.
  - `hidden clock creates no widget`.
  - `search hidden → no search position but shortcuts start on row 0`.
  - `every shortcut gets a position` and `no two positions overlap` (via `resolveLayout` with a big grid: output equals saved cells).
  - `old backup imports` (pure part): `migrateToBoard` on a v1 backup fixture's `settings` + `shortcuts` returns positions for every shortcut id.
- [ ] **Step 2: Run to verify FAIL.**
- [ ] **Step 3: Implement** `migrate.ts`, persistence and backup changes.
- [ ] **Step 4: Run to verify PASS**; build green.
- [ ] **Step 5: Checkpoint.**

---

### Task 5: Board rendering and pages (no dragging yet)

**Files:**
- Create: `src/features/board/Board.tsx`, `src/features/board/useBoard.ts`, `src/features/board/PageDots.tsx`
- Create: `src/state/board.ts` (UI-only `useBoardUI` store: `{ page: number; setPage(n: number): void }`, not persisted)
- Modify: `src/App.tsx` (render `<Board />` in place of the `SearchBar` + `ShortcutGrid` stack; Simple mode unchanged)
- Modify: `src/styles/index.css` (board, page track, page, dots; remove `.grid-scroll` / `.grid` rules no longer used)
- Delete: `src/features/shortcuts/ShortcutGrid.tsx` (its `TileBody`, `SortableTile` body and `AddTile` move into `src/features/board/items.tsx` as `ShortcutItem`, `AddItem`, `SearchItem`)
- Test: `src/features/board/useBoard.test.ts` (pure helpers only)

**Interfaces:**
- Consumes: Tasks 1–4; `SearchBar`, `ShortcutIconView`, `shortcutMenu`, `menuPoint`.
- Produces:
  ```ts
  // useBoard.ts
  export interface BoardEntry { id: string; kind: 'search' | 'add' | 'shortcut' | 'widget'; span: Span }
  export function boardEntries(s: { settings: Settings; shortcuts: Shortcut[]; widgets: Widget[] }, m: Metrics, grid: PageGrid): BoardEntry[]
  export function clampPage(page: number, count: number): number
  export function useBoard(): { grid: PageGrid; metrics: Metrics; placed: Placed[]; pages: number; entries: Map<string, BoardEntry> }  // recomputes on resize (ResizeObserver on the board element) and store changes
  // Board.tsx
  export function Board(): JSX.Element
  ```
  Effect in `useBoard`: entries without a saved position get one via `placeNew` and are written once with `useLayout.setMany` (the only write outside drops/adds).

- [ ] **Step 1: Write the failing tests**: `boardEntries` omits search when `search.visible` is false; includes Add tile; widget spans come from `widgetSpan`; `clampPage(5, 3)` → 2, `clampPage(-1, 3)` → 0.
- [ ] **Step 2: Run to verify FAIL.**
- [ ] **Step 3: Implement.** Page track: a flex row of `100%`-wide pages translated by `-page * 100%` with `spring.default` (instant under reduced motion). Each page is a CSS grid `repeat(cols, cellW)` × `repeat(rows, cellH)` with `gapX/gapY`, centred in the board area; items use `gridColumn: x+1 / span w`, `gridRow: y+1 / span h` and `m.div layout` so position changes glide. Dots (`PageDots`) only when `pages > 1`; click → `setPage`. Page switching: horizontal wheel/trackpad (accumulate `deltaX`, or `deltaY` with Shift, threshold 60, 450 ms cool-down), `PageUp`/`PageDown` when no field is focused. Clamp `page` whenever `pages` shrinks.
- [ ] **Step 4: Run tests PASS; build green.**
- [ ] **Step 5: Browser check** (Claude in Chrome, owner's Chrome, reloaded unpacked build): page looks like before (search on top, shortcuts below, centred); resizing the window re-fits without changing `chrome.storage.local.layout` (inspect via `javascript_tool`).
- [ ] **Step 6: Checkpoint.**

---

### Task 6: Drag and drop, keyboard move, edge flip

**Files:**
- Create: `src/features/board/drag.ts` (sensors, activator filter, keyboard coordinate getter)
- Modify: `src/features/board/Board.tsx`, `src/features/board/items.tsx`, `src/styles/index.css` (ghost)
- Test: `src/features/board/drag.test.ts`

**Interfaces:**
- Consumes: `dropAt`, `cellAt`, `toPlacement`, `useLayout.set`, `useBoardUI` (Task 5).
- Produces:
  ```ts
  export function isEditableTarget(target: EventTarget | null): boolean   // input, textarea, select, [contenteditable], [data-no-drag] (incl. ancestors up to the item)
  export class BoardPointerSensor extends PointerSensor {}             // activator skips isEditableTarget; distance 6
  export class BoardKeyboardSensor extends KeyboardSensor {}           // activator skips isEditableTarget; Space starts
  export function cellKeyboardCoordinates(m: Metrics): KeyboardCoordinateGetter   // one pitch per arrow
  export const EDGE_ZONE_PX = 40, EDGE_HOLD_MS = 600
  ```

- [ ] **Step 1: Write the failing tests** (`drag activators ignore editable targets`): `isEditableTarget` true for an `input`, a `textarea`, an element inside `[data-no-drag]`, a `contenteditable` element; false for an `a`, a `div`. Use minimal fake elements with `closest`/`tagName` (node environment — no jsdom).
- [ ] **Step 2: Run to verify FAIL.**
- [ ] **Step 3: Implement.** `DndContext` over the whole board with `DragOverlay` (portaled, as today). On drag move: compute the overlay rect's top-left → `cellAt` relative to the current page origin → `dropAt(placed without active, span, page, x, y, grid)` → render a ghost (`.board-ghost`, faint rounded fill, no grid lines) at the result. Edge hold: pointer within `EDGE_ZONE_PX` of the left/right board edge for `EDGE_HOLD_MS` → `setPage(page ± 1)` (allow `pages` for a new last page while dragging). On drop: `useLayout.set(id, toPlacement(result.page, result.x, result.y, grid))`; nothing else written. Escape cancels. Clicks on shortcut links after a drag must not navigate (suppress the click that follows a drag end). Announcements: "Moved {name} to page {n}, row {r}, column {c}".
- [ ] **Step 4: Run tests PASS; build green.**
- [ ] **Step 5: Browser check**: drag a shortcut to an empty area → snaps; drop on another item → nearest free, other item unmoved; drag to right edge and hold → page 2 created; keyboard: Tab to a shortcut, Space, arrows, Space; typing in the search bar and pressing Space types a space.
- [ ] **Step 6: Checkpoint.**

---

### Task 7: Widget frame, clock widget port, add / remove / resize, menus

**Files:**
- Create: `src/features/widgets/registry.tsx` (type → `{ Component, Options?, icon }`)
- Create: `src/features/widgets/WidgetFrame.tsx`, `src/features/widgets/WidgetOptions.tsx` (popover/dialog for "Edit Widget…"), `src/features/widgets/actions.ts`
- Create: `src/features/widgets/clock/ClockWidget.tsx` (ported from `src/features/clock/ClockWidget.tsx`, which is deleted; resize handle generalised into `WidgetFrame`)
- Modify: `src/features/shortcuts/actions.ts` (`backgroundMenu`: "Add Shortcut Here…", "Add Widget Here…", wallpaper, Simple Mode, Settings; `removeShortcut` keeps the layout entry so Undo restores the spot)
- Modify: `src/features/shortcuts/ShortcutEditor.tsx` (new shortcut placed via `placeNew` on the current page, or at the "Here" cell)
- Modify: `src/state/ui.ts` (`SettingsSection`: `'clock'` → `'widgets'`; `editor` add-mode carries optional `at: { page, x, y }`; new `widgetOptions: string | null`, `gallery: { page, x, y } | null`)
- Test: `src/features/widgets/actions.test.ts`

**Interfaces:**
- Consumes: Tasks 1–6; `useLiquidGlass`; `ClockFace`, `faceSizes`, `faceSpan`.
- Produces:
  ```ts
  export interface WidgetProps<T extends WidgetType> { widget: Extract<Widget, { type: T }>; size: WidgetSize; preview?: boolean }
  export const REGISTRY: { [T in WidgetType]: { Component: ComponentType<WidgetProps<T>>; Options?: ComponentType<WidgetProps<T>>; icon: LucideIcon } }
  export function WidgetFrame(props: { widget: Widget; children: ReactNode; glass?: boolean }): JSX.Element   // glass default true; clock passes false (faces paint their own background)
  // actions.ts
  export function addWidget(type: WidgetType, at?: { page: number; x: number; y: number }): Widget
  export function removeWidget(id: string): void       // toast with Undo (restores widget; position entry kept)
  export function resizeWidget(id: string, size: WidgetSize): void   // keeps top-left; if blocked → dropAt nearest free
  export function widgetMenu(w: Widget): MenuEntry[]   // sizes (checked), Edit Widget…, Remove Widget
  ```

- [ ] **Step 1: Write the failing tests** (pure parts of `actions.ts`, with stores reset between tests): `addWidget places at the anchor of the current page`, `addWidget honours at`, `addWidget on a full page goes to the next page`, `resizeWidget keeps the top-left when free`, `resizeWidget moves to the nearest free spot when blocked`, `removeWidget then undo restores the same position`.
- [ ] **Step 2: Run to verify FAIL.**
- [ ] **Step 3: Implement.** `WidgetFrame`: `.material glass-clear squircle widget` with `useLiquidGlass(ref, { lens: 'large' })`, corner resize grip (pointer drag snaps to the nearest allowed size as the clock does today; arrow keys step sizes), right-click → `widgetMenu`, "Edit Widget…" opens `WidgetOptions` beside the widget. Pause lens refraction while any drag is active if Task 16's frame check shows drops below 60 fps.
- [ ] **Step 4: Run tests PASS; build green.**
- [ ] **Step 5: Browser check**: existing clock (if any) appears where it was; resize via grip and menu; remove + Undo; "Add Widget Here…" places at the click cell.
- [ ] **Step 6: Checkpoint.**

---

### Task 8: Settings — Widgets and Layout sections

**Files:**
- Create: `src/features/settings/sections/WidgetsSection.tsx` (replaces `ClockSection.tsx`, which is deleted; its Simple-mode options and Time group move here unchanged)
- Create: `src/features/widgets/Gallery.tsx` (live previews via each `Component` with `preview`, click → `addWidget(type, gallery.at)`); Battery listed only when `navigator.getBattery` reports a battery
- Modify: `src/features/settings/SettingsPanel.tsx` (section `widgets`, label "Widgets", icon `LayoutDashboard`), `src/features/settings/sections/LayoutSection.tsx` (title "Layout"; drop removed controls; add **Tidy Up** and **Reset Layout**, both with Undo toast)
- Modify: every `openSettings('clock')` call → `'widgets'`
- Test: `src/features/board/tidy.test.ts` for `tidyCurrentPage()` / `resetLayout()` helpers (in `src/features/board/actions.ts`)

**Interfaces:**
- Produces: `tidyCurrentPage(): void`, `resetLayout(): void` (re-runs the migration's default arrangement for current items), both pushing an Undo that restores the previous `positions` object. Connections group renders `<CalendarConnection />` (Task 15) and `<StocksAccess />` (Task 14); until those tasks land, render nothing.

- [ ] **Step 1: Failing tests**: `tidyCurrentPage only changes items on the current page`, `undo restores positions exactly`, `resetLayout positions every item`.
- [ ] **Step 2: Run to verify FAIL.**
- [ ] **Step 3: Implement**; Widgets section order: Gallery, Clock mode (Widget / Simple) + Simple options, Time (24-hour, seconds), Weather units, Connections.
- [ ] **Step 4: Tests PASS; build green.**
- [ ] **Step 5: Checkpoint.**

---

### Task 9: Calendar and Today widgets (local)

**Files:**
- Create: `src/features/widgets/calendar/month.ts`, `CalendarWidget.tsx`, `TodayWidget.tsx`
- Test: `src/features/widgets/calendar/month.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export function firstWeekday(locale?: string): 0 | 1 | 6   // Intl.Locale weekInfo when available; 'en-US' → 0, 'en-GB' → 1
  export function monthMatrix(year: number, month: number, firstDay: number): (number | null)[][]   // 4–6 weeks × 7
  export interface CalEvent { id: string; title: string; start: Date; end: Date; allDay: boolean; color?: string }
  export function eventsOn(events: CalEvent[], day: Date): CalEvent[]   // all-day first, then by start
  ```
  Both widgets read events through `useCalendarEvents()` from Task 15; until then it returns `{ connected: false, events: [] }` (create the hook stub in `src/features/widgets/calendar/useCalendarEvents.ts` now).

- [ ] **Step 1: Failing tests**: `monthMatrix(2026, 1, 0)` (February 2026) first row `[1,2,3,4,5,6,7]`, 4 rows; `monthMatrix(2026, 0, 1)` January 2026 starts with 3 nulls (Thursday); `eventsOn` includes a multi-day event on its middle day and orders all-day first.
- [ ] **Step 2: FAIL. Step 3: Implement** — Calendar S: month name in red accent, weekday initials, today in a red circle (reference screenshot); M: + today's events list. Today S: weekday (red, uppercase) + big day number; M: + "Up Next" events, or "No events today" only when connected, quiet date-only face otherwise. Midnight rollover via `useNow(false)`.
- [ ] **Step 4: PASS; build. Step 5: Checkpoint.**

---

### Task 10: Tasks widget

**Files:**
- Create: `src/features/widgets/tasks/tasks.ts`, `TasksWidget.tsx`
- Test: `src/features/widgets/tasks/tasks.test.ts`

**Interfaces:**
- Produces (pure, return new config): `addTask(c, text)`, `toggleTask(c, id)`, `editTask(c, id, text)` (empty text removes), `removeTask(c, id)`, `moveTask(c, from, to)`, `clearDone(c)`; all typed `(c: WidgetConfigs['tasks'], …) => WidgetConfigs['tasks']`.

- [ ] **Step 1: Failing tests** for each function, including `addTask trims and ignores blank`, `editTask with empty text removes`, `moveTask out of range is a no-op`.
- [ ] **Step 2: FAIL. Step 3: Implement** — title editable, Enter adds, checkbox circles as in the reference, inline edit on double-click, drag-reorder inside the list via `@dnd-kit/sortable` (list container `data-no-drag` so it doesn't move the widget), "Clear Completed" when any are done; S shows first 4 items + count, M 8, L scrolls.
- [ ] **Step 4: PASS; build. Step 5: Checkpoint.**

---

### Task 11: Ask AI widget

**Files:**
- Create: `src/features/widgets/ask/providers.ts`, `AskWidget.tsx`, `AskOptions.tsx`
- Test: `src/features/widgets/ask/providers.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // AskProvider is imported from defs.ts (Task 3)
  export const PROVIDERS: Record<AskProvider, { name: string; home: string; query?: (q: string) => string }>
  export function askTarget(p: AskProvider, q: string): { url: string; copy: boolean }
  ```
  Starting table (verify each in the browser in Step 5 and correct the table + tests if a site changed):
  chatgpt `https://chatgpt.com/?q=`, claude `https://claude.ai/new?q=`, perplexity `https://www.perplexity.ai/search?q=`, grok `https://grok.com/?q=`, copilot `https://copilot.microsoft.com/?q=`; gemini `https://gemini.google.com/app` and deepseek `https://chat.deepseek.com/` have no query → `copy: true`.

- [ ] **Step 1: Failing tests**: query is `encodeURIComponent`-encoded (`'a b&c'` → `a%20b%26c`); copy providers return their home and `copy: true`; empty query opens home with `copy: false`.
- [ ] **Step 2: FAIL. Step 3: Implement** — "Ask anything" field (`data-no-drag`), provider picker (logo via `ShortcutIconView`-style favicon), Enter → `navigate` respecting `general.openIn` and Cmd/Ctrl; copy case writes clipboard then toasts "Question copied — paste it into {name}". L adds a row of provider quick-launch buttons.
- [ ] **Step 4: PASS; build.**
- [ ] **Step 5: Browser check** each provider opens with the question (or toast + clipboard).
- [ ] **Step 6: Checkpoint.**

---

### Task 12: Countdown, Focus timer, Battery, and the shared remote-data hook

**Files:**
- Create: `src/features/widgets/countdown/countdown.ts`, `CountdownWidget.tsx`, `CountdownOptions.tsx`
- Create: `src/features/widgets/focus/focus.ts`, `FocusWidget.tsx`, `FocusOptions.tsx`, `public/sounds/chime.mp3` (short, generated or CC0)
- Create: `src/features/widgets/battery/BatteryWidget.tsx`
- Create: `src/lib/remote.ts`
- Test: `countdown.test.ts`, `focus.test.ts`, `src/lib/remote.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export function countdown(target: { date: string; time: string }, now: Date): { kind: 'future' | 'today' | 'past'; days: number; hours?: number }
  // focus.ts — pure transitions on WidgetConfigs['focus']
  export function start(c, now: number), pause(c, now: number), reset(c), skip(c), remaining(c, now: number): number, finished(c, now: number): boolean
  // remote.ts
  export async function cached<T>(key: string, maxAgeMs: number, load: () => Promise<T>, now?: number): Promise<{ data: T; at: number; stale: boolean }>
  export function useRemote<T>(key: string | null, maxAgeMs: number, load: () => Promise<T>): { data: T | null; error: string | null; loading: boolean; at: number | null }
  export const RETRY_MIN_MS = 60_000
  ```
  `useRemote`: show cache immediately, refresh when older than `maxAgeMs` and the tab is visible, on failure keep data, set `error`, wait at least `RETRY_MIN_MS` (doubling to 15 min) before retrying.

- [ ] **Step 1: Failing tests**: countdown — tomorrow → `future, days 1`; same date → `today`; 3 days ago → `past, days 3`; with time set and < 24 h left → `hours`. Focus — `start` sets `endsAt = now + focusMin*60000`; `pause` stores `remainingMs` and clears `endsAt`; `start` after pause resumes from `remainingMs`; `finished` true at `endsAt`; `skip` swaps phase and resets length. Remote — `cached` returns fresh data without calling `load`, calls `load` when stale, keeps old data when `load` rejects; `useRemote backs off after failure` tested through an exported pure `nextRetry(failures: number): number` (60 s, 120 s, … capped at 900 s).
- [ ] **Step 2: FAIL. Step 3: Implement.** Focus state lives in the widget config (persisted, so all tabs agree); at finish: play chime, toast, set `document.title` until focus; stated limit (no background alerts) in the options footer. Battery: ring + % + bolt when charging; listens to `levelchange`/`chargingchange`.
- [ ] **Step 4: PASS; build. Step 5: Checkpoint.**

---

### Task 13: Weather widget

**Files:**
- Create: `src/features/widgets/weather/openMeteo.ts`, `WeatherWidget.tsx`, `WeatherOptions.tsx`
- Test: `openMeteo.test.ts` with fixtures in `src/features/widgets/weather/fixtures/`

**Interfaces:**
- Produces:
  ```ts
  export interface Forecast { now: { temp: number; code: number; isDay: boolean }; today: { high: number; low: number }; hours: { time: string; temp: number; code: number }[]; days: { date: string; high: number; low: number; code: number }[] }
  export function forecastUrl(lat: number, lon: number, units: 'c' | 'f'): string
  export function parseForecast(json: unknown): Forecast | null
  export function parsePlaces(json: unknown): { name: string; admin?: string; country?: string; lat: number; lon: number }[]
  export function weatherInfo(code: number, isDay: boolean): { label: string; icon: LucideIcon }
  ```
  URL: `https://api.open-meteo.com/v1/forecast?latitude=…&longitude=…&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=6&temperature_unit=celsius|fahrenheit`. Geocoding: `https://geocoding-api.open-meteo.com/v1/search?name=…&count=6&format=json`. Cache key `cache:weather:{lat},{lon},{units}`, max age 30 min.

- [ ] **Step 1: Failing tests**: parse a real recorded response (fetch once with curl into the fixture); `returns null for malformed payload` (`{}`, `null`, missing `current`); hours start at the current hour and hold 6; `weatherInfo` maps 0/2/61/95 to clear/partly cloudy/rain/thunderstorm.
- [ ] **Step 2: FAIL. Step 3: Implement** — options: city search + "Use My Location" (`navigator.geolocation`; on denial show the reason); empty state "Choose a city" opens options; offline shows last data with "Updated hh:mm".
- [ ] **Step 4: PASS; build. Step 5: Browser check S/M/L, °C/°F. Step 6: Checkpoint.**

---

### Task 14: Stocks widget

**Files:**
- Create: `src/features/widgets/stocks/yahoo.ts`, `StocksWidget.tsx`, `StocksOptions.tsx`, `StocksAccess.tsx`
- Test: `yahoo.test.ts` with recorded fixtures

**Interfaces:**
- Produces:
  ```ts
  export const YAHOO_ORIGIN = 'https://query1.finance.yahoo.com/*'
  export interface Quote { symbol: string; name: string; price: number; change: number; changePct: number; currency: string; points: number[]; marketOpen: boolean }
  export function chartUrl(symbol: string): string   // /v8/finance/chart/{encodeURIComponent(symbol)}?range=1d&interval=5m
  export function parseChart(json: unknown): Quote | null
  export function parseSymbolSearch(json: unknown): { symbol: string; name: string; exchange: string }[]   // /v1/finance/search?q=…&quotesCount=6&newsCount=0
  export async function hasStocksAccess(): Promise<boolean>; export async function requestStocksAccess(): Promise<boolean>
  ```
  Change = price − `chartPreviousClose`; `points` drop nulls; `marketOpen` from `currentTradingPeriod.regular` vs `regularMarketTime`. Cache `cache:stock:{symbol}`, max age 5 min.

- [ ] **Step 1: Failing tests**: parse `^DJI` fixture (name "Dow Jones Industrial Average", positive/negative change sign), nulls removed from points, `returns null for malformed payload`, `chartUrl('^DJI')` encodes `%5EDJI`.
- [ ] **Step 2: FAIL. Step 3: Implement** — S: symbol, name, change (green ▲ / red ▼), sparkline SVG with gradient fill, price large (reference screenshot); M: up to 4 rows; without access the widget shows "Allow Yahoo Finance" button → `requestStocksAccess` (must be called from the click); `StocksAccess` row in Settings › Widgets › Connections.
- [ ] **Step 4: PASS; build. Step 5: Browser check with ^DJI and AAPL. Step 6: Checkpoint.**

---

### Task 15: Google Calendar connection (owner involvement)

**Files:**
- Modify: `public/manifest.json` (`"permissions"` += `"identity"`; add `"key"`)
- Create: `src/features/widgets/calendar/google.ts`, `CalendarConnection.tsx`; replace the `useCalendarEvents` stub
- Create: `docs/google-calendar-setup.md`; link it from Settings and README
- Test: `google.test.ts` with fixtures

**Interfaces:**
- Produces:
  ```ts
  export const SCOPE = 'https://www.googleapis.com/auth/calendar.readonly'
  export function authUrl(clientId: string, redirectUri: string, interactive: boolean): string   // response_type=token, prompt=none when !interactive, prompt=consent select_account when interactive
  export function tokenFromRedirect(url: string): { token: string; expiresAt: number } | null   // reads the #fragment
  export function parseEvents(json: unknown, calendarColor?: string): CalEvent[]
  export async function connect(): Promise<void>; export async function disconnect(): Promise<void>; export async function getToken(interactive: boolean): Promise<string | null>
  export function useCalendarEvents(): { connected: boolean; events: CalEvent[]; error: string | null; reconnect(): void }
  ```
  Events: calendarList (`/users/me/calendarList?minAccessRole=reader`, keep `selected`), then per calendar `/calendars/{id}/events?timeMin=<month start>&timeMax=<month end>&singleEvents=true&orderBy=startTime&maxResults=250`; cache `cache:gcal:{yyyy-mm}`, 10 min. 401 → one silent `getToken(false)` retry, then `error: 'reconnect'`.

- [ ] **Step 1: Generate the fixed key** (one-off, private key discarded): `openssl genrsa 2048 | openssl rsa -pubout -outform DER | base64 -w0` → manifest `key`; compute the ID (`sha256` of the DER, first 32 hex chars mapped `0-f` → `a-p`) and record the redirect URI `https://<id>.chromiumapp.org/` in `docs/google-calendar-setup.md`.
- [ ] **Step 2: Failing tests**: `authUrl` contains client id, encoded redirect, scope, `response_type=token`, `prompt=none` only when not interactive; `tokenFromRedirect` parses `#access_token=…&expires_in=3599` and returns null on `#error=…`; `parseEvents` handles all-day (`date`) and timed (`dateTime`) events, skips cancelled, `returns null`-equivalent (empty list) for malformed payload.
- [ ] **Step 3: FAIL. Step 4: Implement**; `CalendarConnection`: client-ID field (stored under `gcal`), Connect / Disconnect, status, setup-guide link, shows the redirect URI with a Copy button.
- [ ] **Step 5: Tests PASS; build green.**
- [ ] **Step 6: Owner step (blocking):** remind the owner to export a backup with images *before* loading this build; then hand over `docs/google-calendar-setup.md` + the redirect URI; wait for the client ID. Then, in the owner's Chrome: load the new build, import the backup (verify layout migrated and all wallpapers/icons back), paste client ID, Connect, verify events in Today/Calendar, dots, then revoke the token in session storage to verify silent refresh, and remove access at myaccount.google.com to verify "Reconnect".
- [ ] **Step 7: Checkpoint.**

---

### Task 16: Music widget (always visible)

**Files:**
- Create: `src/features/widgets/music/MusicWidget.tsx`, `src/features/widgets/music/lastTrack.ts`
- Modify: `src/features/media/NowPlaying.tsx` (export `Artwork`, `Meta`, `Transport`, `Progress` for reuse; no behaviour change to the floating player)
- Modify: `src/features/widgets/defs.ts` (add `'music'` type: sizes `['small','medium']`, config `Record<string, never>`), `src/features/widgets/registry.tsx`
- Test: `src/features/widgets/music/lastTrack.test.ts`

**Interfaces:**
- Consumes: `useMedia`, `currentSession`, `requestAccess`, `control` from `src/features/media/media.ts`; `WidgetFrame` (Task 7).
- Produces:
  ```ts
  export interface LastTrack { title: string; artist: string; artwork: string | null; url: string; tabId: number; at: number }
  export const LAST_TRACK_KEY = 'cache:music:last'
  export function toLastTrack(session: MediaSession, now: number): LastTrack
  export function sanitizeLastTrack(value: unknown): LastTrack | null
  ```

- [ ] **Step 1: Failing tests**: `toLastTrack` copies title/artist/artwork/url/tabId; `sanitizeLastTrack` returns null for `{}`, non-string title, non-http(s) url; keeps a valid object.
- [ ] **Step 2: FAIL. Step 3: Implement** — playing: artwork, title, artist, transport, progress (M), bars animation; whenever the current session changes, save `toLastTrack` under `LAST_TRACK_KEY`. Idle (no session): last track dimmed with "Not Playing", click focuses its tab if it still exists (`chrome.tabs.update(tabId, {active:true})` + window focus) else opens its URL; nothing ever played → "Not Playing" with a music icon. `access === false` → "Allow Access" button calling `requestAccess()` from the click. The widget never unmounts or hides when playback stops.
- [ ] **Step 4: PASS; build. Step 5: Browser check: play a YouTube video → widget shows it; close the tab → widget stays, shows the last track. Step 6: Checkpoint.**

---

### Task 17: End-to-end verification and polish

**Files:**
- Modify: `README.md` (features table: board, pages, widgets, connections; remove obsolete grid settings text), any CSS/margin tuning found here (update Task 2 tests if margins change; every widget includes Music)

- [ ] **Step 1: Full suite**: `npm test` (2 workers) and `npm run build` — both green; paste summary counts.
- [ ] **Step 2: Browser pass** (Claude in Chrome, record `board_and_widgets.gif`): light and dark wallpapers; every widget at every size; drag/snap/nearest-free/edge-flip/keyboard; shrink window to ~800×600 then restore → saved layout unchanged; two tabs open → a move in one appears in the other; Simple mode still works; Now Playing and settings button never covered.
- [ ] **Step 3: Performance**: Chrome performance trace while dragging over a page with 6+ widgets; if frames drop below 60 fps, pause lens refraction during drag (Task 7 hook) and re-measure.
- [ ] **Step 4: Report** to the owner: what was verified, anything not verified, the backup/import step, and that nothing is committed.
