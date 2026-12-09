# Pane — New Tab

A calm, private Chrome new tab: your wallpaper, a Spotlight-style search bar, the sites you use, a free-floating board of widgets and what's playing in your other tabs, rendered in a Liquid Glass–inspired material. Everything runs and is stored on your device; there is no backend, account, analytics or remote code.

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

**Upgrading from a build without the board:** export a backup once, first. Open **Settings → Advanced** in the old build and export a backup with images, load the new build, then import that backup. This build has a fixed extension ID, because the manifest carries a `key` (so the Google Calendar redirect URI never changes), so Chrome treats it as a new extension with empty storage. Your shortcuts, clock and wallpapers come across and are arranged on the board as they were.

**Google Calendar** (optional): the Today widget can show your events once you connect your own Google OAuth client; follow [docs/google-calendar-setup.md](docs/google-calendar-setup.md). The client ID stays in `chrome.storage.local` and the token in `chrome.storage.session`, neither included in a backup.

After changing the source, run `npm run build` again and click the reload icon on the extension's card.

`npm run dev` serves the page at `http://localhost:5173` for UI work. Outside the extension, storage falls back to `localStorage`, searches go to Google, and Chrome's favicon cache is unavailable.

## Using it

| | |
| --- | --- |
| Search | Type anywhere, or press `/` or `⌘K` / `Ctrl+K`. Addresses open directly; anything else uses the browser's default search engine, or the one picked in **Settings → Search → Search engine** (Google, Bing, DuckDuckGo, Brave, Ecosia, Startpage, Perplexity, Kagi, or any address with `%s`). `⌘`/`Ctrl` + `Enter` opens a new tab. |
| Add a shortcut | Click **+**, paste a URL. The name and icon are filled in automatically. Under the icon, the editor shows every icon it found for the site, each as it will look on the board: the site's full icon, its logo on the icon background, the browser's copy and a letter. The best one is chosen for you; choose another and it stays, never replaced by a later lookup. **Choose Icon…** uses your own image. |
| Edit, remove | Right-click a shortcut (or press the context-menu key). Removing can be undone from the toast. |
| The board | Everything on the page floats on a board: the search bar, shortcuts, the Add tile and widgets can all be dragged. Items snap to an invisible grid and settle into the nearest free spot. The one exception is the page's exact horizontal middle: drag an item close to it and it snaps there, half a cell between columns if it must, and stays centred when the window changes size. The search bar always stays centred across the page, whatever its width or the window size: dragging it only moves it up or down, and other items make room for it. The board has iPad-style pages: swipe sideways on a trackpad or `Shift` + scroll to flip, use the dots, or press `PageUp` / `PageDown`. To move an item from the keyboard, focus it and press `Space` to pick it up, then the arrow keys to step it one cell (stepping past the side of a page carries it onto the page beside it), and `Space` again to drop it or `Escape` to cancel. **Settings → Layout** has **Tidy Up** and **Reset Layout** (both can be undone) and the icon size, spacing and label options. |
| Widgets | Right-click the background and choose **Add Widget Here…**, or use **Settings → Widgets**: point at a widget and choose **Add**, or choose the widget itself to open its page with a preview and that widget's settings. Right-click a widget to pick a size or remove it, choose **Edit Widget…** to open its page in **Settings → Widgets** with that widget's own options, or choose **Resize** to outline it and drag its edges or corners; `Escape` or a click outside finishes. Sizes are in cells, wide by high; the first size is the default. See the list below. |
| Wallpaper | Drop an image anywhere on the page, or use **Settings → Wallpaper**. **Browse Online** searches Unsplash or Pexels; choosing a photo downloads it at 4K and applies it. |
| Simple mode | The button at the bottom of the settings sidebar, or **Simple Mode** in the background menu; **Settings → Widgets** then shows only the simple-mode clock options. Only the wallpaper and a large clock show: Lock Screen, Rounded (both tinted with the wallpaper's colour), Liquid Glass (frosted stencil digits), Flip or Embossed. Lock Screen can add a row of round widgets: this month, two world clocks and rings for how much of today, this week and this year has passed, all worked out on the device. Choose the digits' font: Pane Rounded or Pane Stencil (both drawn by Pane, so they look the same everywhere), SF Pro (the installed copy on Apple devices, Inter elsewhere, since SF Pro can't be bundled), Outfit, Manrope, Space Grotesk, Fraunces, JetBrains Mono or Bebas Neue, or keep each style's default. Glass digits ripple and refract the wallpaper like the other glass surfaces. The settings button appears when you point at its corner. |
| Now Playing | While a tab plays audio or video, a player shows its artwork, title, artist and progress, with play/pause, previous/next (or 10-second jumps for videos without tracks), seeking on the bar (click, drag or arrow keys) and mute. It appears in one of six places (top or bottom; left, center or right; **Settings → Now Playing**, or drag it and it snaps to the nearest place), in a **Full** or **Compact** style (compact unfolds into the full player while pointed at). Click the artwork or title to go to the tab; with several tabs playing, the list button switches between them. After a pause it stays for a minute so you can resume, longer while pointed at. Right-click it for more, such as hiding it until the next track. The first time something plays, Pane offers it in place: choose **Allow…** to give it access to your tabs. |
| Settings | The button in the bottom-right corner, or right-click the background. Double-click any slider to reset it. |
| Browser menu | `Shift` + right-click. |

### Widgets

Add a widget from **Settings → Widgets** (point at it and choose **Add**) or **Add Widget Here…** in the background menu. Each widget goes on the board once (each clock style counts as its own widget), so a widget already there has no **Add**; Sticky Notes are the exception, and you can add as many as you like. Choosing a widget in **Settings → Widgets**, or **Edit Widget…** on the board, opens its own page with its settings.

| Widget | Sizes (wide × high cells) | What it does |
| --- | --- | --- |
| Clock | Medium, Small, Large (cell counts depend on the style) | 16 styles: a lock-screen clock with glass digits, iOS-style analog and digital faces, a world clock, soft neumorphic faces, and Material-style dot-matrix, capsule and cookie faces. Each style has its own tile in the widget list and can be on the board once. Each clock's page in **Settings → Widgets** sets 24-hour time and seconds, the World clock's page its cities, and the Bold clock's page its colours and background. Bold has 12 colour presets, shown as the clock itself; the time, the two round dots between hours and minutes, and the weekday can each then be set to a solid colour or a gradient (with its direction), from swatches or a colour picker, and **Reset Colours** goes back to the default. Its background is Frosted or Glass, with an opacity slider, as for the icons; on glass, the black parts turn white. |
| Calendar | Small 2 × 2, Medium 4 × 2, Large 4 × 4 | This month, with today marked. Medium adds next month beside it; Large shows this month larger. Its page in **Settings → Widgets** sets the background, as for Tasks. |
| Today | Small 2 × 2, Medium 4 × 2 | Today's weekday and date. Medium adds up to two of today's events that haven't ended yet when Google Calendar is connected, and the month and year when it isn't. |
| Tasks | Small 2 × 2, Medium 4 × 2, Large 4 × 4 | A titled checklist kept on the device. Small shows three tasks and how many more; the larger sizes scroll. Drag a task's grip to reorder. Its page in **Settings → Widgets** sets the background: Frosted or Glass, with an opacity slider, as for the icons; Frosted can follow the theme or stay light or dark. |
| Sticky Note | Medium 4 × 2, Small 2 × 2, Large 4 × 4 | A solid-coloured note. Click it to write, click anywhere else to stop; it saves as you type, and drags like any widget when you aren't editing it. Right-click it for **Edit Note**, **Customise…**, **Resize**, **Duplicate** and **Delete**. **Customise…** opens its page in **Settings → Widgets**, with 12 colour presets and, for that note alone, a title, background and text colours, text size, weight and alignment. |
| Weather | Small 2 × 2, Medium 4 × 2, Large 4 × 4 | Current conditions and forecast for a place you search, from [Open-Meteo](https://open-meteo.com/); °C or °F on its page in **Settings → Widgets**. |
| Countdown | Small 2 × 2, Medium 4 × 2 | A titled countdown in days (or hours on the day) to a date, with an optional time. |
| Focus Timer | Small 2 × 2, Medium 4 × 2 | A focus and break timer with minutes you choose (25 and 5 by default). |
| Battery | Small 2 × 2 | Charge level and charging state. Offered only on devices with a battery. |

### Connections

The Today page in **Settings → Widgets** manages Google Calendar, which uses your own OAuth client with read-only access ([setup](docs/google-calendar-setup.md)); it powers Today.

## Permissions

| Permission | Why |
| --- | --- |
| `storage` | Settings, shortcut list and wallpaper metadata (`chrome.storage.local`). |
| `unlimitedStorage` | Lets IndexedDB hold full-resolution wallpapers, including 4K images. |
| `favicon` | Reads Chrome's local favicon cache, for Now Playing's tab icons and for shortcuts whose icon can't be found at a sharp size online. |
| `search` | Sends queries to the user's default search engine (`chrome.search.query`). |
| `identity` | Signs in to Google Calendar with your own OAuth client (`chrome.identity`). |
| `scripting` | Adds the Now Playing scripts to pages, once access to sites is given. |
| Access to sites (optional) | Asked for only when Now Playing is turned on. Lets Pane see what's playing in your tabs and control it, and read the artwork's colour. Chrome describes it as reading and changing data on all websites; the scripts read only media state and send it only to Pane's own open tabs. **Remove Access to Tabs** in Settings gives it back. |

Pane makes network requests only for site icons, when you use **Browse Online**, and for widgets. Site icons come from your shortcut sites (and the search engines' sites while the custom engine picker is open); when a site has no large icon of its own, and while you add or edit a shortcut to offer its icon among the choices, Pane asks Google's favicon service (`t3.gstatic.com`), which receives the site's address. Browse Online uses the Unsplash or Pexels API and image servers. The widgets use Open-Meteo for Weather, Google sign-in (`accounts.google.com`) and the Google Calendar API for Today once you connect Google Calendar. With Now Playing on, Pane also loads the playing track's artwork.

There is no server. Weather, quotes and calendar data are cached locally in `chrome.storage.local` and shown when a refresh fails. The Google client ID and token, like the online photo keys, are never in a backup.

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
    board/                 free-floating paged board: grid, drag, pages, tidy up
    widgets/               widget definitions and the widget set (calendar, tasks, weather, ...)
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

## License

Copyright © 2026 Sangik Ghosh. All rights reserved.

Pane is proprietary software. It is **not open source**: the source is public so the work can be seen, not so it can be reused. Under the [LICENSE](LICENSE.md) you may view the code on GitHub and build and run an unmodified copy for your own personal, non-commercial use. Copying, modifying, redistributing, republishing (including to the Chrome Web Store or any other store), commercial use and reuse of the code, wallpapers, icons or design in other projects all need the copyright owner's written permission. Forks made through GitHub's own features stay under the same terms.

This repository is maintained by its owner alone and does not accept outside contributions: issues, discussions, the wiki and pull requests from others are turned off, and only the owner can push, create or delete branches and tags. GitHub still lets anyone view, clone, download and fork a public repository; those copies remain under the license.

Third-party libraries and fonts that Pane installs from npm keep their own licenses (MIT, ISC, Apache 2.0 and the SIL Open Font License); see the [LICENSE](LICENSE.md) for the list. For permissions, contact [@SangikGhosh](https://github.com/SangikGhosh).
