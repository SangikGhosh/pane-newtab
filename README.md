# Pane — New Tab

A calm, private Chrome new tab: your wallpaper, a Spotlight-style search bar, the sites you use and what's playing in your other tabs, rendered in a Liquid Glass–inspired material. Everything runs and is stored on your device; there is no backend, account, analytics or remote code.

## Install

Requires Node 20+ and Chrome 120+ (Chrome 139+ for continuous squircle corners).

```bash
npm install
npm run build
```

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the `dist` folder.
4. Open a new tab. Chrome asks once whether to keep the new tab page; choose **Keep it**.

**Upgrading from a build without the board:** the new build has a different extension ID, because the manifest now carries a fixed `key` (so the Google Calendar redirect URI never changes), so Chrome starts it empty. Before loading it, open **Settings → Advanced** in the old build and export a backup with images. After loading the new build, import that backup; your shortcuts, clock and wallpapers come across and are arranged on the board as they were.

**Google Calendar** (optional): the Calendar and Today widgets can show your events once you connect your own Google OAuth client; follow [docs/google-calendar-setup.md](docs/google-calendar-setup.md). The client ID stays in `chrome.storage.local` and the token in `chrome.storage.session`, neither included in a backup.

After changing the source, run `npm run build` again and click the reload icon on the extension's card.

`npm run dev` serves the page at `http://localhost:5173` for UI work. Outside the extension, storage falls back to `localStorage`, searches go to Google, and Chrome's favicon cache is unavailable.

## Using it

| | |
| --- | --- |
| Search | Type anywhere, or press `/` or `⌘K` / `Ctrl+K`. Addresses open directly; anything else uses the browser's default search engine, or the one picked in **Settings → Search → Search engine** (Google, Bing, DuckDuckGo, Brave, Ecosia, Startpage, Perplexity, Kagi, or any address with `%s`). `⌘`/`Ctrl` + `Enter` opens a new tab. |
| Add a shortcut | Click **+**, paste a URL. The name and icon are filled in automatically. |
| Edit, remove | Right-click a shortcut (or press the context-menu key). Removing can be undone from the toast. |
| Reorder | Drag a shortcut, or focus it and press `Space`, the arrow keys, then `Space`. |
| Wallpaper | Drop an image anywhere on the page, or use **Settings → Wallpaper**. **Browse Online** searches Unsplash or Pexels; choosing a photo downloads it at 4K and applies it. |
| Clock | Right-click the background and choose **Add Clock…**, or use **Settings → Clock**. The clock sits in the shortcut grid like a home-screen widget, covering 2 × 2 cells (4 × 2 for wide styles), and can be dragged among the shortcuts. Pick one of 16 styles: a lock-screen clock with glass digits, iOS-style analog and digital faces, a world clock, soft neumorphic faces, and Material-style dot-matrix, capsule and cookie faces. Right-click the clock to change or remove it. The Lock Screen clock comes in three sizes, Small (2 × 1), Medium (4 × 2) and Large (6 × 3, with the full date): choose one from its right-click menu or **Settings → Clock → Size**, or drag the grip that appears at its corner on hover. The grid keeps a row of shortcuts in view under a large clock. |
| Simple mode | **Settings → Clock → Simple**, or **Simple Mode** in the background menu. Only the wallpaper and a large clock show: Lock Screen, Rounded (both tinted with the wallpaper's colour), Liquid Glass (frosted stencil digits), Flip or Embossed. Lock Screen can add a row of round widgets: this month, two world clocks and rings for how much of today, this week and this year has passed, all worked out on the device. Choose the digits' font: Pane Rounded or Pane Stencil (both drawn by Pane, so they look the same everywhere), SF Pro (the installed copy on Apple devices, Inter elsewhere, since SF Pro can't be bundled), Outfit, Manrope, Space Grotesk, Fraunces, JetBrains Mono or Bebas Neue, or keep each style's default. Glass digits ripple and refract the wallpaper like the other glass surfaces. The settings button appears when you point at its corner. |
| Now Playing | While a tab plays audio or video, a player shows its artwork, title, artist and progress, with play/pause, previous/next (or 10-second jumps for videos without tracks), seeking on the bar (click, drag or arrow keys) and mute. It appears in one of six places (top or bottom; left, center or right; **Settings → Now Playing**, or drag it and it snaps to the nearest place), in a **Full** or **Compact** style (compact unfolds into the full player while pointed at). Click the artwork or title to go to the tab; with several tabs playing, the list button switches between them. After a pause it stays for a minute so you can resume, longer while pointed at. Right-click it for more, such as hiding it until the next track. The first time something plays, Pane offers it in place: choose **Allow…** to give it access to your tabs. |
| Settings | The button in the bottom-right corner, or right-click the background. Double-click any slider to reset it. |
| Browser menu | `Shift` + right-click. |

## Permissions

| Permission | Why |
| --- | --- |
| `storage` | Settings, shortcut list and wallpaper metadata (`chrome.storage.local`). |
| `unlimitedStorage` | Lets IndexedDB hold full-resolution wallpapers, including 4K images. |
| `favicon` | Reads Chrome's local favicon cache, so most icons need no network request. |
| `search` | Sends queries to the user's default search engine (`chrome.search.query`). |
| `scripting` | Adds the Now Playing scripts to pages, once access to sites is given. |
| Access to sites (optional) | Asked for only when Now Playing is turned on. Lets Pane see what's playing in your tabs and control it, and read the artwork's colour. Chrome describes it as reading and changing data on all websites; the scripts read only media state and send it only to Pane's own open tabs. **Remove Access to Tabs** in Settings gives it back. |

Pane makes network requests only for site icons (to your shortcut sites, and to the search engines' sites while the custom engine picker is open) and, when you use **Browse Online**, to the Unsplash or Pexels API and image servers. Both APIs allow cross-origin requests, so no host permissions are needed. With Now Playing on, Pane also loads the playing track's artwork.

### Online wallpapers

Unsplash and Pexels each need a free key from the person using Pane: an *Access Key* from an app created at [unsplash.com/oauth/applications](https://unsplash.com/oauth/applications), or an *API key* from [pexels.com/api](https://www.pexels.com/api/). Pane asks for it the first time you browse, checks it with one search, and keeps it in `chrome.storage.local`, apart from the settings so it is never included in a backup. Unsplash's demo keys allow 50 requests an hour; Pexels allows 200.

As both services ask, each downloaded photo keeps its credit, shown under the wallpaper thumbnails while it is in use, and choosing an Unsplash photo reports the download to Unsplash.

## Design system

### Material: Liquid Glass

One material, `.material`, at four strengths. Each level sets `--m-alpha` (tint), `--m-blur` (frost), `--m-lift` (shadow depth) and `--m-glow` (inner glow).

| Level | Used for | Tint | Frost |
| --- | --- | --- | --- |
| `mat-thin` | Glass icon plates, the add tile | 0.08 | 6 px |
| `mat-regular` | Search bar, corner button | 0.16 | 8 px |
| `mat-float` | Menus, toast | 0.60 | 24 px |
| `mat-thick` | Settings panel, dialogs | 0.50 | 30 px |

Every surface is built from the same layers:

- **Refraction.** `src/lib/liquidGlass.ts` gives every glass surface its own edge lens through `backdrop-filter`, after [srdavo/liquid-glass](https://github.com/srdavo/liquid-glass): a displacement map of the surface's rounded shape (neutral in the middle, red and green ramps at the edges) bends the wallpaper inwards round the rim, the red, green and blue channels by slightly different amounts. The map is stretched over the surface's box, so it follows a surface that changes size and is redrawn to fit every few frames, and it deepens while a button or tile is held. The glass clock digits get a lens shaped like their strokes, built from the digit mask. A 40% veil and a 1px light rim come from CSS.
- **Clear glass** (`.glass-clear`) on the search bar, glass icons, the add tile and the corner button, like Control Center buttons: a light veil in every theme instead of a dark tint, brightening and saturating what is behind it, a stronger rim and glare, and on icons a bezel that spans the whole plate, so it bends light like a lens. Large panels stay frosted so their text reads well.
- **Specular rim.** A quiet hairline around the whole shape, faintly iridescent, a little brighter on the arcs where light enters (top left) and exits (bottom right). The arc length is set in pixels, so small icons and large panels catch the same amount of light.
- **Bevel.** A faint band of light just inside the rim, masked to the same two arcs, so the edge has depth without looking outlined.
- **Inner glow and glare.** A soft glow all the way around the inside of the edge, and a gentle glare on the lit top-left side.
- **Separation.** A 0.5 px outer hairline and a two-step ambient shadow.

Glass is tinted by the wallpaper's average colour. Refraction can be turned off in **Appearance → Liquid refraction**, and turns off automatically with Reduce transparency (the app setting or the system preference).

### Adaptive appearance

When a wallpaper is added, Pane measures its CIE lightness overall and in the centre (where the UI sits), plus its average colour. Bundled wallpapers ship with these values precomputed. At runtime the lightness is adjusted for the current brightness, contrast and dim settings, and then decides:

- **Glass tone.** Light glass with dark text when the displayed centre lightness is above 0.58, otherwise dark glass with light text (in the default *Adaptive* theme).
- **Shortcut label colour.** Dark when the centre lightness is above 0.68, otherwise white with a soft shadow.
- **Separation.** Stronger rims and shadows when the glass and wallpaper are close in tone.

### Shape

Shapes follow Apple's approach:

- **Continuous corners** (`corner-shape: squircle`) on surfaces: panels, groups, fields, icons. Apple's continuous corners blend over 1.528 × their nominal radius, while a CSS squircle curves over exactly its `border-radius`, so radii are scaled ×1.528 where supported.
- **App-icon corners** for shortcut icons and other app-like icons: 22.37% of the icon's size, the iOS app-icon shape (the *Corner radius* setting defaults to 22%).
- **Capsules** for controls: search bar, buttons, segmented controls, switches, toast. **Circles** for icon-only buttons.
- **Concentric nesting.** An inner radius is its container's radius minus the padding between them: panel 26 px − 16 px padding = 10 px groups; menu 14 px − 5 px = 9 px items. The tokens are in `:root` in `src/styles/index.css`.

### Spacing and type

- A 4 / 8 px grid (Tailwind's spacing scale).
- The system font stack (SF Pro, Segoe UI Variable), with bundled Inter as the fallback.
- Sizes: body 13 px, labels 12 px, panel titles 15 px semibold with negative tracking. Weights stay between 400 and 600.

### Motion

The values are in `src/design/motion.ts`:

- **Springs are critically damped** (no overshoot): 0.38 s default, 0.26 s for small surfaces, 0.44 s for panels. Only a drop carries a little bounce.
- **CSS hover and press feedback** use a sampled spring curve (`--ease-spring`). Press responds on pointer-down.
- **Panels grow from the control that opened them,** and close back into it.
- **The wallpaper crossfades** only after the new image has fully decoded.
- **Only `transform` and `opacity` are animated,** never blur.
- **Reduced motion.** The *System* setting follows `prefers-reduced-motion`: slides and scales are dropped and fades are kept.

## Architecture

```
src/
  main.tsx                 restores state, then renders; warms lazy chunks when idle
  App.tsx                  page composition
  design/                  motion tokens, lazily loaded Motion features
  styles/index.css         tokens, material, components
  lib/                     storage adapters, IndexedDB, URL rules, image analysis, liquid glass
  state/                   Zustand stores (settings, shortcuts, wallpapers, UI) and persistence
  features/
    appearance/            settings + wallpaper analysis → CSS variables
    wallpaper/             renderer, uploads, drag-and-drop, Unsplash / Pexels browser
    search/                search bar and navigation
    media/                 Now Playing: media sessions in other tabs, the player
    clock/                 widget faces (SVG), simple-mode clocks, digit fonts and drawing, time and time-zone helpers
    shortcuts/             grid, tiles, icon resolution, editor
    settings/              lazily loaded panel and sections
    config/                backup export / import
  ui/                      controls, context menu, dialog, toast
```

### Now Playing

No background worker. Once access is given, two scripts are registered for every page (`chrome.scripting.registerContentScripts`):

- `public/media/hook.js` runs in the page's own world from the start, so it sees what the page tells the media session (title, artist, artwork, position, and its play, pause, track and seek handlers) and its `<audio>`/`<video>` elements. It ignores muted autoplay and clips under 5 seconds.
- `public/media/bridge.js` runs in the isolated world and relays between the hook (DOM events) and Pane's open tabs (`chrome.runtime` messages).

A new tab asks every tab to report when it opens, and pages report whenever playback changes; the position is extrapolated between reports. Commands call the page's own handlers, as the system media controls do, falling back to the media element. A tab already playing when access is given gets the scripts then, but its previous/next handlers can only be seen after it reloads, so until then it gets 10-second jumps.

### Storage

- `chrome.storage.local` holds settings, shortcuts, wallpaper metadata (including photo credits) and the online photo keys, and keeps open tabs in sync.
- IndexedDB holds the original wallpaper files, their thumbnails and custom icons, all as Blobs.
- Images that nothing refers to any more are cleaned up when the browser is idle.

### Startup

`public/boot.js` re-applies the last theme classes, layout variables and a ~1 KB wallpaper placeholder before the first paint. Settings changes are applied as CSS variables, so they don't re-render React. Only about 87 KB (gzipped) of code loads on start; Motion's animation features, the settings panel and the editor load afterwards.

### Backups

**Settings → Advanced → Export** writes a single JSON file. With *Include images*, it also embeds your own wallpapers and icons. Importing replaces settings and shortcuts, and adds any wallpapers you don't already have.

## Regenerating the bundled wallpapers

```bash
npm run wallpapers
```

`scripts/generate-assets.py` (needs NumPy and Pillow) renders the six original abstract wallpapers, their thumbnails, the extension icons and `src/features/wallpaper/bundled.json`, which holds the precomputed lightness, tint and placeholder for each wallpaper.
