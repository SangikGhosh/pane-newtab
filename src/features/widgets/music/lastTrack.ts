import type { MediaSession } from '../../media/media'

export interface LastTrack {
  title: string
  artist: string
  artwork: string | null
  url: string
  tabId: number
  at: number
}

export const LAST_TRACK_KEY = 'cache:music:last'

export function toLastTrack(session: MediaSession, now: number): LastTrack {
  const { title, artist, artwork, url, tabId } = session
  return { title, artist, artwork, url, tabId, at: now }
}

/** A stored value read back; only http(s) pages can be reopened. */
export function sanitizeLastTrack(value: unknown): LastTrack | null {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  if (typeof v.title !== 'string' || typeof v.artist !== 'string' || typeof v.url !== 'string') return null
  if (!/^https?:\/\//i.test(v.url) || typeof v.tabId !== 'number' || typeof v.at !== 'number') return null
  return { title: v.title, artist: v.artist, artwork: typeof v.artwork === 'string' ? v.artwork : null, url: v.url, tabId: v.tabId, at: v.at }
}
