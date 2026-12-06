import { create } from 'zustand'
import { clamp, isExtension } from '../../lib/env'

/*
 * Now Playing: audio and video playing in other tabs.
 * public/media/hook.js runs in each page's own world, reading its media session and media
 * elements; public/media/bridge.js relays between it and every open Pane tab. Both are
 * registered only once the person allows access to sites, which is optional.
 */

export interface QueueItem {
  title: string
  artist: string
  artwork: string | null
}

export interface MediaState {
  title: string
  artist: string
  album: string
  artwork: string | null
  playing: boolean
  /** When playback last started or stopped (ms since the epoch). */
  since: number
  /** Seconds at `at`, advancing by `rate` per second while playing. */
  position: number
  at: number
  rate: number
  /** Seconds; 0 when unknown. */
  duration: number
  live: boolean
  video: boolean
  actions: { prev: boolean; next: boolean; seek: boolean }
  /** Up next, on the sites whose queue Pane can read (YouTube Music, YouTube, Spotify). */
  queue: QueueItem[]
}

export interface MediaSession extends MediaState {
  key: string
  tabId: number
  frameId: number
  windowId: number
  url: string
  muted: boolean
}

export type MediaAction = 'play' | 'pause' | 'next' | 'prev' | 'seekto' | 'seekby'

/** Paused media stays on screen this long, so it can be resumed. */
export const LINGER_MS = 60_000

const ORIGINS = ['http://*/*', 'https://*/*']
const BRIDGE = 'media/bridge.js'
const HOOK = 'media/hook.js'
const SCRIPTS = (
  [
    { id: 'pane-media-bridge', js: [BRIDGE], world: 'ISOLATED' },
    { id: 'pane-media-hook', js: [HOOK], world: 'MAIN' },
  ] as const
).map((script): chrome.scripting.RegisteredContentScript => ({ ...script, js: [...script.js], matches: ORIGINS, allFrames: true, runAt: 'document_start' }))
const COMMAND = 'pane:media-command'

interface MediaStore {
  /** Whether Pane may see media in other tabs; null outside the extension or until known. */
  access: boolean | null
  /** Some tab is playing sound: known without access, so access can be offered then. */
  audible: boolean
  sessions: Record<string, MediaSession>
  /** A session chosen from the list, kept until another one starts playing. */
  picked: { key: string; at: number } | null
}

export const useMedia = create<MediaStore>()(() => ({ access: null, audible: false, sessions: {}, picked: null }))
const set = useMedia.setState

if (isExtension) {
  const refresh = () => void chrome.permissions.contains({ origins: ORIGINS }).then((access) => set({ access }))
  refresh()
  chrome.permissions.onAdded.addListener(refresh)
  chrome.permissions.onRemoved.addListener(refresh)
}

export function positionAt(state: MediaState, now = Date.now()): number {
  const position = state.position + (state.playing ? ((now - state.at) / 1000) * state.rate : 0)
  return state.duration ? clamp(position, 0, state.duration) : Math.max(0, position)
}

/** The session the player shows: the one picked, else the one that most recently started playing. */
export function currentSession({ sessions, picked }: MediaStore): MediaSession | null {
  const list = Object.values(sessions)
  const playing = list.filter((s) => s.playing)
  const chosen = picked && sessions[picked.key]
  if (chosen && !playing.some((s) => s !== chosen && s.since > picked.at)) return chosen
  const pool = playing.length ? playing : list
  return pool.reduce<MediaSession | null>((best, s) => (!best || s.since > best.since ? s : best), null)
}

const text = (value: unknown) => (typeof value === 'string' ? value.trim().slice(0, 300) : '')
const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0)
const imageUrl = (value: unknown) => (typeof value === 'string' && /^(https?:|data:image\/)/.test(value) ? value : null)

function sanitize(input: unknown): MediaState | null {
  if (!input || typeof input !== 'object') return null
  const s = input as Record<string, unknown>
  const actions = (s.actions ?? {}) as Record<string, unknown>
  return {
    title: text(s.title),
    artist: text(s.artist),
    album: text(s.album),
    artwork: imageUrl(s.artwork),
    playing: s.playing === true,
    since: num(s.since),
    position: Math.max(0, num(s.position)),
    at: num(s.at) || Date.now(),
    rate: num(s.rate),
    duration: Math.max(0, num(s.duration)),
    live: s.live === true,
    video: s.video === true,
    actions: { prev: actions.prev === true, next: actions.next === true, seek: actions.seek === true },
    queue: (Array.isArray(s.queue) ? s.queue.slice(0, 10) : []).flatMap((item: Record<string, unknown>) =>
      item && text(item.title) ? [{ title: text(item.title), artist: text(item.artist), artwork: imageUrl(item.artwork) }] : [],
    ),
  }
}

function patch(key: string, change: Partial<MediaSession>) {
  set((s) => (s.sessions[key] ? { sessions: { ...s.sessions, [key]: { ...s.sessions[key], ...change } } } : s))
}

function drop(match: (session: MediaSession) => boolean) {
  set((s) => {
    const sessions = Object.fromEntries(Object.entries(s.sessions).filter(([, session]) => !match(session)))
    return Object.keys(sessions).length === Object.keys(s.sessions).length ? s : { sessions }
  })
}

async function ensureScripts() {
  const registered = await chrome.scripting.getRegisteredContentScripts({ ids: SCRIPTS.map((s) => s.id) })
  const missing = SCRIPTS.filter((script) => !registered.some((r) => r.id === script.id))
  // Another Pane tab may register them at the same moment.
  if (missing.length) await chrome.scripting.registerContentScripts(missing).catch(() => {})
}

/** Asks a tab to report; a tab opened before access was given gets the scripts if it plays. */
async function probe(tabId: number, inject: boolean) {
  try {
    await chrome.tabs.sendMessage(tabId, { type: COMMAND, command: { action: 'report' } })
  } catch {
    if (!inject) return
    try {
      await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, files: [BRIDGE] })
      await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, files: [HOOK], world: 'MAIN' })
    } catch {
      // A page no extension may script, such as the Chrome Web Store.
    }
  }
}

async function connect() {
  await ensureScripts().catch(() => {})
  const tabs = await chrome.tabs.query({ url: ORIGINS })
  await Promise.all(tabs.map((tab) => tab.id !== undefined && probe(tab.id, tab.audible === true)))
}

const refreshAudible = () => void chrome.tabs.query({ audible: true }).then((tabs) => set({ audible: tabs.length > 0 }))

let watchers = 0
let stopWatching = () => {}

/** Follows media in other tabs while any watcher is mounted; returns the function that leaves, the last one stopping it. */
export function watchMedia(): () => void {
  if (!isExtension) return () => {}
  if (watchers++ === 0) stopWatching = startWatching()
  let left = false
  return () => {
    if (left) return
    left = true
    if (--watchers === 0) stopWatching()
  }
}

function startWatching(): () => void {

  const onMessage = (message: unknown, sender: chrome.runtime.MessageSender) => {
    const tab = sender.tab
    if (sender.id !== chrome.runtime.id || tab?.id === undefined || (message as { type?: string })?.type !== 'pane:media') return
    const key = `${tab.id}:${sender.frameId ?? 0}`
    const state = sanitize((message as { state?: unknown }).state)
    if (!state) return drop((s) => s.key === key)
    const session: MediaSession = {
      ...state,
      key,
      tabId: tab.id,
      frameId: sender.frameId ?? 0,
      windowId: tab.windowId,
      url: tab.url ?? sender.url ?? '',
      muted: tab.mutedInfo?.muted ?? false,
    }
    set((s) => ({ sessions: { ...s.sessions, [key]: session } }))
  }
  const onUpdated = (tabId: number, change: chrome.tabs.OnUpdatedInfo) => {
    if (change.mutedInfo) for (const s of Object.values(useMedia.getState().sessions)) if (s.tabId === tabId) patch(s.key, { muted: change.mutedInfo.muted })
    if (change.audible === undefined) return
    refreshAudible()
    const { access, sessions } = useMedia.getState()
    if (change.audible && access && !Object.values(sessions).some((s) => s.tabId === tabId)) void probe(tabId, true)
  }
  const onRemoved = (tabId: number) => drop((s) => s.tabId === tabId)

  chrome.runtime.onMessage.addListener(onMessage)
  chrome.tabs.onUpdated.addListener(onUpdated)
  chrome.tabs.onRemoved.addListener(onRemoved)
  const unsubscribe = useMedia.subscribe((s, prev) => {
    if (s.access && !prev.access) void connect()
    if (!s.access && prev.access) set({ sessions: {}, picked: null })
  })
  if (useMedia.getState().access) void connect()
  refreshAudible()

  return () => {
    chrome.runtime.onMessage.removeListener(onMessage)
    chrome.tabs.onUpdated.removeListener(onUpdated)
    chrome.tabs.onRemoved.removeListener(onRemoved)
    unsubscribe()
    set({ sessions: {}, picked: null })
  }
}

/** Must be called straight from a click: Chrome asks only in response to one. */
export async function requestAccess(): Promise<boolean> {
  const granted = await chrome.permissions.request({ origins: ORIGINS }).catch(() => false)
  if (granted) set({ access: true })
  return granted
}

export async function removeAccess(): Promise<void> {
  await chrome.scripting.unregisterContentScripts({ ids: SCRIPTS.map((s) => s.id) }).catch(() => {})
  await chrome.permissions.remove({ origins: ORIGINS })
  set({ access: false })
}

/** Sends a command to the session's page, showing its effect at once. */
export function control(session: MediaSession, action: MediaAction, time = 0): void {
  const now = Date.now()
  const position = positionAt(session, now)
  if (action === 'play' || action === 'pause') patch(session.key, { playing: action === 'play', since: now, position, at: now })
  else if (action === 'seekto') patch(session.key, { position: time, at: now })
  else if (action === 'seekby') patch(session.key, { position: clamp(position + time, 0, session.duration || Infinity), at: now })
  send(session, { action, time })
}

/** Plays a song from the session's queue, matched by title in case the queue moved. */
export function playQueued(session: MediaSession, index: number): void {
  send(session, { action: 'jump', time: index, title: session.queue[index]?.title })
}

/** Asks the session's page for a fresh report, such as its queue as it is now. */
export function refresh(session: MediaSession): void {
  send(session, { action: 'report' })
}

function send(session: MediaSession, command: { action: string; time?: number; title?: string }) {
  chrome.tabs.sendMessage(session.tabId, { type: COMMAND, command }, { frameId: session.frameId }).catch(() => drop((s) => s.key === session.key))
}

export function pick(key: string): void {
  set({ picked: { key, at: Date.now() } })
}

export function showTab(session: MediaSession): void {
  void chrome.tabs.update(session.tabId, { active: true })
  void chrome.windows.update(session.windowId, { focused: true })
}

export function setMuted(session: MediaSession, muted: boolean): void {
  patch(session.key, { muted })
  void chrome.tabs.update(session.tabId, { muted })
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}
