import { AnimatePresence, animate, m, useDragControls, useMotionValue } from 'motion/react'
import { AppWindowMac, AudioLines, EyeOff, ListMusic, Maximize2, Minimize2, RotateCcw, RotateCw, Settings2, Volume2, VolumeX, X } from 'lucide-react'
import { useEffect, useReducer, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { flushSync } from 'react-dom'
import { spring } from '../../design/motion'
import { clamp, isExtension } from '../../lib/env'
import { useLiquidGlass } from '../../lib/liquidGlass'
import { useSettings, type MediaPosition } from '../../state/settings'
import { toast, useUI } from '../../state/ui'
import { menuPoint } from '../shortcuts/actions'
import { chromeFaviconUrl, monogramStyle } from '../shortcuts/favicon'
import { LINGER_MS, control, currentSession, hostOf, pick, playQueued, positionAt, refresh, requestAccess, setMuted, showTab, useMedia, watchMedia, type MediaSession } from './media'

const HIDDEN_KEY = 'pane:media-hidden'
const trackId = (s: MediaSession) => `${s.key}|${s.title}`

export function NowPlaying() {
  const enabled = useSettings((s) => s.settings.media.visible)
  return isExtension && enabled ? <Dock /> : null
}

function Dock() {
  useEffect(watchMedia, [])
  const access = useMedia((s) => s.access)
  const audible = useMedia((s) => s.audible)
  const session = useMedia(currentSession)
  const position = useSettings((s) => s.settings.media.position)
  const [hidden, setHidden] = useState(() => localStorage.getItem(HIDDEN_KEY))
  const [held, setHeld] = useState(false)
  const [, recheck] = useReducer((n: number) => n + 1, 0)

  // Paused media leaves once it has lingered; re-check when that time comes.
  useEffect(() => {
    if (!session || session.playing) return
    const left = session.since + LINGER_MS - Date.now()
    if (left <= 0) return
    const timer = setTimeout(recheck, left + 50)
    return () => clearTimeout(timer)
  }, [session])

  const hide = (s: MediaSession) => {
    localStorage.setItem(HIDDEN_KEY, trackId(s))
    setHidden(trackId(s))
    setHeld(false)
  }
  const showing = session && hidden !== trackId(session) && (session.playing || held || Date.now() - session.since < LINGER_MS)

  return (
    <div className="media-dock" data-position={position}>
      <AnimatePresence>
        {access === false && audible && <AccessPrompt key="access" top={position.startsWith('top')} />}
        {access && showing && <Player key="player" session={session} onHold={setHeld} onHide={() => hide(session)} />}
      </AnimatePresence>
    </div>
  )
}

/** Where a player centred on this rectangle snaps to: thirds across, halves down. */
function snapTarget(rect: DOMRect): MediaPosition {
  const x = rect.left + rect.width / 2
  const y = rect.top + rect.height / 2
  const column = x < innerWidth / 3 ? 'left' : x > (innerWidth * 2) / 3 ? 'right' : 'center'
  return `${y < innerHeight / 2 ? 'top' : 'bottom'}-${column}`
}

function Player({ session, onHold, onHide }: { session: MediaSession; onHold: (held: boolean) => void; onHide: () => void }) {
  const { position, style } = useSettings((s) => s.settings.media)
  const update = useSettings((s) => s.update)
  const sessions = useMedia((s) => s.sessions)
  const wrapper = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const controls = useDragControls()
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const dragged = useRef(false)
  const [dragging, setDragging] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [keyboard, setKeyboard] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const leaveTimer = useRef(0)
  const accent = useArtworkColor(session.artwork)
  const top = position.startsWith('top')
  const full = style === 'full'
  // The compact player unfolds into the full one while it is pointed at or used from the keyboard.
  const expanded = full || hovered || keyboard || listOpen
  const all = Object.values(sessions)
  const queue = session.queue
  const listLabel = queue.length ? 'Playing Next' : 'Media in Other Tabs'

  // One lens whether compact or full, so the glass stays the same material as it unfolds.
  useLiquidGlass(surface, { lens: 'large' })
  useEffect(() => onHold(hovered || listOpen), [hovered, listOpen, onHold])
  useEffect(() => () => onHold(false), [onHold])
  useEffect(() => () => clearTimeout(leaveTimer.current), [])

  useEffect(() => {
    if (!listOpen) return
    const close = (event: Event) => {
      if (event instanceof globalThis.KeyboardEvent ? event.key === 'Escape' : !wrapper.current?.contains(event.target as Node)) setListOpen(false)
    }
    addEventListener('pointerdown', close)
    addEventListener('keydown', close)
    return () => {
      removeEventListener('pointerdown', close)
      removeEventListener('keydown', close)
    }
  }, [listOpen])

  const onDragEnd = () => {
    const el = wrapper.current!
    const before = el.getBoundingClientRect()
    flushSync(() => {
      setDragging(false)
      update('media', { position: snapTarget(before) })
    })
    // Lay out at the new place, then glide there from where it was let go.
    const dock = el.parentElement!.getBoundingClientRect()
    x.set(before.left - dock.left - el.offsetLeft)
    y.set(before.top - dock.top - el.offsetTop)
    void animate(x, 0, spring.drop)
    void animate(y, 0, spring.drop)
  }

  const openMenu = (event: MouseEvent) => {
    event.preventDefault()
    useUI.getState().openMenu({
      ...menuPoint(event),
      entries: [
        { label: 'Show in Tab', icon: AppWindowMac, onSelect: () => showTab(session) },
        { label: session.muted ? 'Unmute Tab' : 'Mute Tab', icon: session.muted ? Volume2 : VolumeX, onSelect: () => setMuted(session, !session.muted) },
        'separator',
        { label: full ? 'Compact Player' : 'Full Player', icon: full ? Minimize2 : Maximize2, onSelect: () => update('media', { style: full ? 'compact' : 'full' }) },
        { label: 'Now Playing Settings…', icon: Settings2, onSelect: () => useUI.getState().openSettings('media') },
        'separator',
        { label: 'Hide Until Next Track', icon: EyeOff, onSelect: onHide },
      ],
    })
  }

  return (
    <>
      <m.div
        ref={wrapper}
        // State classes live here: the surface's own class list also holds liquid glass's.
        className={`media-player${expanded ? '' : ' is-compact'}${dragging ? ' is-dragging' : ''}`}
        style={{ x, y }}
        drag
        dragControls={controls}
        dragListener={false}
        dragMomentum={false}
        onPointerDown={(e) => {
          dragged.current = false
          if (e.button === 0 && !(e.target as Element).closest('[data-no-drag]')) controls.start(e)
        }}
        onDragStart={() => {
          dragged.current = true
          setListOpen(false)
          setDragging(true)
        }}
        onDragEnd={onDragEnd}
        onClickCapture={(e) => {
          if (!dragged.current) return
          e.stopPropagation()
          e.preventDefault()
          dragged.current = false
        }}
        onPointerEnter={() => {
          clearTimeout(leaveTimer.current)
          setHovered(true)
        }}
        // A moment's grace, so passing over the edge doesn't fold it away.
        onPointerLeave={() => {
          leaveTimer.current = window.setTimeout(() => setHovered(false), 300)
        }}
        onFocus={(e) => e.target.matches(':focus-visible') && setKeyboard(true)}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setKeyboard(false)}
        onContextMenu={openMenu}
      >
        <m.div
          ref={surface}
          role="region"
          aria-label="Now Playing"
          className="material now-playing squircle"
          style={{ '--np-accent': accent, transformOrigin: top ? 'top center' : 'bottom center' } as CSSProperties}
          initial={{ opacity: 0, y: top ? -14 : 14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: dragging ? 1.03 : 1 }}
          exit={{ opacity: 0, y: top ? -10 : 10, scale: 0.97, transition: spring.snappy }}
          transition={spring.panel}
        >
          <div className="np-head">
            <Artwork key={session.artwork ?? session.url} session={session} />
            <Meta session={session} />
            {/* One after the other: the level meter and the mini controls never overlap or leave a ghost behind. */}
            <div className="np-slot">
              <AnimatePresence initial={false} mode="wait">
                {expanded ? (
                  <m.div key="level" className="self-start" {...SWAP}>
                    <Bars playing={session.playing} />
                  </m.div>
                ) : (
                  <m.div key="mini" className="np-mini" {...SWAP}>
                    <Transport session={session} compact />
                  </m.div>
                )}
              </AnimatePresence>
            </div>
          </div>
          <AnimatePresence initial={false}>
            {expanded && (
              <m.div
                key="more"
                className="np-more"
                initial={{ height: 0, opacity: 0 }}
                // The controls fade before the panel folds around them, so they are never seen half clipped.
                animate={{ height: 'auto', opacity: 1, transition: { ...spring.default, opacity: { duration: 0.2, delay: 0.1 } } }}
                exit={{ height: 0, opacity: 0, transition: { ...spring.default, opacity: { duration: 0.1 } } }}
              >
                {session.live ? <div className="np-live">Live</div> : session.duration > 0 && <Progress session={session} />}
                <div className="np-controls">
                  <button
                    type="button"
                    className="np-btn is-minor"
                    aria-label={listLabel}
                    aria-expanded={listOpen}
                    disabled={!queue.length && all.length < 2}
                    onClick={() => {
                      if (!listOpen) refresh(session)
                      setListOpen(!listOpen)
                    }}
                  >
                    <ListMusic size={18} strokeWidth={2} />
                  </button>
                  <Transport session={session} />
                  <button
                    type="button"
                    className="np-btn is-minor"
                    aria-label={session.muted ? 'Unmute tab' : 'Mute tab'}
                    onClick={() => setMuted(session, !session.muted)}
                  >
                    {session.muted ? <VolumeX size={18} strokeWidth={2} /> : <Volume2 size={18} strokeWidth={2} />}
                  </button>
                </div>
              </m.div>
            )}
          </AnimatePresence>
          {/* The hairline sits at the bottom edge: it shows once the panel has folded, not while it is still tall. */}
          <AnimatePresence initial={false}>
            {!expanded && !session.live && session.duration > 0 && (
              <m.div
                key="hairline"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.15, delay: 0.3 } }}
                exit={{ opacity: 0, transition: { duration: 0.08 } }}
              >
                <Progress session={session} thin />
              </m.div>
            )}
          </AnimatePresence>
        </m.div>
        <AnimatePresence>
          {listOpen && (
            <m.div
              role="menu"
              aria-label={listLabel}
              className={`material mat-float squircle shape-menu np-sources ${top ? 'is-below' : 'is-above'}`}
              style={{ transformOrigin: top ? 'top left' : 'bottom left' }}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.12 } }}
              transition={spring.snappy}
            >
              <div className="np-sources-list">
              {queue.length > 0 && <div className="np-sources-title">Playing Next</div>}
              {queue.map((item, i) => (
                <button key={`${i}|${item.title}`} type="button" role="menuitem" className="np-source" onClick={() => playQueued(session, i)}>
                  <Thumb artwork={item.artwork} url={session.url} />
                  <span className="min-w-0 flex-1">
                    <span className="np-title block">{item.title}</span>
                    <span className="np-artist block">{item.artist}</span>
                  </span>
                </button>
              ))}
              {all.length > 1 && <div className="np-sources-title">Playing in Your Tabs</div>}
              {all.length > 1 && all.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  role="menuitem"
                  className="np-source"
                  aria-current={s.key === session.key}
                  onClick={() => {
                    pick(s.key)
                    setListOpen(false)
                  }}
                >
                  <Thumb artwork={s.artwork} url={s.url} />
                  <span className="min-w-0 flex-1">
                    <span className="np-title block">{s.title || hostOf(s.url)}</span>
                    <span className="np-artist block">{s.artist || hostOf(s.url)}</span>
                  </span>
                  <Bars playing={s.playing} />
                </button>
              ))}
              </div>
            </m.div>
          )}
        </AnimatePresence>
      </m.div>
    </>
  )
}

const SWAP = {
  initial: { opacity: 0, scale: 0.8 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.8, transition: { duration: 0.1 } },
  transition: spring.snappy,
}

export function Meta({ session }: { session: MediaSession }) {
  const host = hostOf(session.url)
  return (
    <div className="np-meta" onClick={() => showTab(session)}>
      <m.div key={`${session.title}|${session.artist}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
        <div className="np-title">{session.title || host}</div>
        <div className="np-artist">{session.artist || host}</div>
      </m.div>
    </div>
  )
}

export function Artwork({ session }: { session: MediaSession }) {
  const [failed, setFailed] = useState(false)
  const host = hostOf(session.url)
  const favicon = chromeFaviconUrl(session.url, 64)
  const art = session.artwork && !failed
  return (
    <button type="button" className="np-art" aria-label={`Show in ${host || 'tab'}`} onClick={() => showTab(session)}>
      {art ? (
        <>
          <img src={session.artwork!} alt="" draggable={false} onError={() => setFailed(true)} />
          {favicon && <img className="np-badge" src={favicon} alt="" draggable={false} />}
        </>
      ) : (
        <span className="np-art-fallback" style={monogramStyle(host)}>
          {favicon && <img src={favicon} alt="" draggable={false} />}
        </span>
      )}
    </button>
  )
}

function Thumb({ artwork, url }: { artwork: string | null; url: string }) {
  const [failed, setFailed] = useState(false)
  const favicon = chromeFaviconUrl(url, 32)
  return (
    <span className="np-thumb" style={monogramStyle(hostOf(url))}>
      {artwork && !failed ? (
        <img src={artwork} alt="" draggable={false} loading="lazy" onError={() => setFailed(true)} />
      ) : (
        favicon && <img className="is-icon" src={favicon} alt="" draggable={false} />
      )}
    </span>
  )
}

export function Bars({ playing }: { playing: boolean }) {
  return (
    <span className="np-bars" data-playing={playing} aria-hidden>
      <i />
      <i />
      <i />
      <i />
      <i />
    </span>
  )
}

export function Transport({ session, compact = false }: { session: MediaSession; compact?: boolean }) {
  const { actions, playing } = session
  // Without track handlers (most videos), the outer buttons jump 10 seconds instead.
  const jump = (direction: -1 | 1) => !(direction < 0 ? actions.prev : actions.next) && actions.seek
  const outer = (direction: -1 | 1) =>
    jump(direction) ? (
      <button
        type="button"
        className="np-btn"
        aria-label={direction < 0 ? 'Back 10 seconds' : 'Forward 10 seconds'}
        onClick={() => control(session, 'seekby', direction * 10)}
      >
        <span className="np-jump">
          {direction < 0 ? <RotateCcw size={compact ? 20 : 22} strokeWidth={2} /> : <RotateCw size={compact ? 20 : 22} strokeWidth={2} />}
          <span>10</span>
        </span>
      </button>
    ) : (
      <button
        type="button"
        className="np-btn"
        aria-label={direction < 0 ? 'Previous' : 'Next'}
        disabled={!(direction < 0 ? actions.prev : actions.next)}
        onClick={() => control(session, direction < 0 ? 'prev' : 'next')}
      >
        <SkipGlyph back={direction < 0} />
      </button>
    )
  return (
    <div className="np-transport">
      {!compact && outer(-1)}
      <button type="button" className="np-btn np-play" aria-label={playing ? 'Pause' : 'Play'} onClick={() => control(session, playing ? 'pause' : 'play')}>
        <span className="np-pp" data-playing={playing}>
          <svg className="is-play" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M7 5.1v13.8a1.2 1.2 0 0 0 1.82 1.03l11.2-6.9a1.2 1.2 0 0 0 0-2.06L8.82 4.07A1.2 1.2 0 0 0 7 5.1Z" />
          </svg>
          <svg className="is-pause" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <rect x="5.5" y="4" width="4.6" height="16" rx="1.4" />
            <rect x="13.9" y="4" width="4.6" height="16" rx="1.4" />
          </svg>
        </span>
      </button>
      {outer(1)}
    </div>
  )
}

function SkipGlyph({ back }: { back: boolean }) {
  return (
    <svg className="np-skip" viewBox="0 0 28 24" fill="currentColor" aria-hidden style={back ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M2 6.7v10.6a1.1 1.1 0 0 0 1.7.92L12 13v4.3a1.1 1.1 0 0 0 1.7.92l8.2-5.3a1.1 1.1 0 0 0 0-1.84l-8.2-5.3A1.1 1.1 0 0 0 12 6.7V11L3.7 5.78A1.1 1.1 0 0 0 2 6.7Z" />
    </svg>
  )
}

const pad = (n: number) => String(n).padStart(2, '0')
function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`
}

/** Elapsed and remaining time and a scrubbable bar; `thin` is the compact player's hairline. */
export function Progress({ session, thin = false }: { session: MediaSession; thin?: boolean }) {
  const track = useRef<HTMLDivElement>(null)
  const elapsed = useRef<HTMLSpanElement>(null)
  const remaining = useRef<HTMLSpanElement>(null)
  const [scrub, setScrub] = useState<number | null>(null)
  const { duration } = session
  const seekable = session.actions.seek && !thin

  // Painted straight to the DOM each frame, so playback never re-renders React.
  useEffect(() => {
    let frame = 0
    let shown = ''
    let painted = -1
    const paint = () => {
      const time = scrub ?? positionAt(session)
      // Restyled only when the fill moves visibly, not on every frame.
      const p = duration ? Math.round((time / duration) * 1000) / 1000 : 0
      if (p !== painted) track.current!.style.setProperty('--p', String((painted = p)))
      const label = `${clock(time)}|${clock(duration - time)}`
      if (label !== shown && elapsed.current && remaining.current) {
        shown = label
        elapsed.current.textContent = clock(time)
        remaining.current.textContent = `-${clock(duration - time)}`
        track.current!.setAttribute('aria-valuenow', String(Math.floor(time)))
        track.current!.setAttribute('aria-valuetext', `${clock(time)} of ${clock(duration)}`)
      }
      if (session.playing && scrub === null) frame = requestAnimationFrame(paint)
    }
    paint()
    return () => cancelAnimationFrame(frame)
  }, [session, scrub, duration])

  const timeAt = (event: PointerEvent) => {
    const rect = track.current!.getBoundingClientRect()
    return clamp((event.clientX - rect.left) / rect.width, 0, 1) * duration
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -30, PageUp: 30 }[event.key]
    if (event.key === 'Home') control(session, 'seekto', 0)
    else if (step) control(session, 'seekto', clamp(positionAt(session) + step, 0, duration))
    else return
    event.preventDefault()
  }

  if (thin) return <div ref={track} className="np-hairline" aria-hidden />
  return (
    <div className="np-progress" data-no-drag>
      <span ref={elapsed} className="np-time" />
      <div
        ref={track}
        className="np-track"
        role="slider"
        tabIndex={seekable ? 0 : -1}
        aria-label="Playback position"
        aria-valuemin={0}
        aria-valuemax={Math.floor(duration)}
        aria-disabled={!seekable}
        data-scrubbing={scrub !== null}
        onPointerDown={(e) => {
          if (!seekable || e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          setScrub(timeAt(e))
        }}
        onPointerMove={(e) => scrub !== null && setScrub(timeAt(e))}
        onPointerUp={(e) => {
          if (scrub === null) return
          control(session, 'seekto', timeAt(e))
          setScrub(null)
        }}
        onPointerCancel={() => setScrub(null)}
        onKeyDown={seekable ? onKeyDown : undefined}
      >
        <span className="np-fill" />
      </div>
      <span ref={remaining} className="np-time is-end" />
    </div>
  )
}

const artworkColors = new Map<string, string | null>()

/** A colour from the artwork for the progress bar and level meter, as macOS tints them. */
function useArtworkColor(src: string | null): string | undefined {
  const [, done] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    if (!src || artworkColors.has(src)) return
    let live = true
    void artworkColor(src).then((color) => {
      artworkColors.set(src, color)
      if (live) done()
    })
    return () => {
      live = false
    }
  }, [src])
  return (src && artworkColors.get(src)) || undefined
}

async function artworkColor(src: string): Promise<string | null> {
  try {
    // Site access lets this page read the image's pixels across origins.
    const blob = await (await fetch(src, { credentials: 'omit' })).blob()
    const bitmap = await createImageBitmap(blob, { resizeWidth: 16, resizeHeight: 16, resizeQuality: 'medium' })
    const ctx = new OffscreenCanvas(16, 16).getContext('2d')!
    ctx.drawImage(bitmap, 0, 0)
    bitmap.close()
    const { data } = ctx.getImageData(0, 0, 16, 16)
    // Average weighted towards vivid, mid-tone pixels, so the colour is the artwork's accent.
    let r = 0
    let g = 0
    let b = 0
    let total = 0
    for (let i = 0; i < data.length; i += 4) {
      const max = Math.max(data[i]!, data[i + 1]!, data[i + 2]!)
      const min = Math.min(data[i]!, data[i + 1]!, data[i + 2]!)
      const weight = ((max - min) / 255) ** 2 * (1 - Math.abs((max + min) / 510 - 0.5))
      r += data[i]! * weight
      g += data[i + 1]! * weight
      b += data[i + 2]! * weight
      total += weight
    }
    if (total < 2) return null
    return `oklch(from rgb(${r / total} ${g / total} ${b / total}) 0.8 clamp(0.08, c, 0.16) h)`
  } catch {
    return null
  }
}

function AccessPrompt({ top }: { top: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useLiquidGlass(ref)
  const turnOff = () => {
    const { update } = useSettings.getState()
    update('media', { visible: false })
    toast('Now Playing turned off', { action: { label: 'Undo', run: () => update('media', { visible: true }) } })
  }
  return (
    <m.div
      ref={ref}
      role="region"
      aria-label="Now Playing"
      className="material now-playing squircle np-ask"
      initial={{ opacity: 0, y: top ? -14 : 14, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97, transition: spring.snappy }}
      transition={spring.panel}
    >
      <span className="np-ask-icon">
        <AudioLines size={20} strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="np-title">Something’s playing</div>
        <div className="np-artist">Control it from here</div>
      </div>
      <button type="button" className="btn btn-primary" onClick={() => void requestAccess()}>
        Allow…
      </button>
      <button type="button" className="btn btn-quiet btn-icon text-secondary" aria-label="Turn off Now Playing" onClick={turnOff}>
        <X size={14} strokeWidth={2.2} />
      </button>
    </m.div>
  )
}
