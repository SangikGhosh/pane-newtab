import { Music } from 'lucide-react'
import { useEffect, useState } from 'react'
import { isExtension } from '../../../lib/env'
import { onExternalChange, storageGet, storageSet } from '../../../lib/storage'
import { monogramStyle } from '../../shortcuts/favicon'
import { Artwork, Bars, Meta, Progress, Transport } from '../../media/NowPlaying'
import { currentSession, hostOf, requestAccess, useMedia, watchMedia, type MediaSession } from '../../media/media'
import type { WidgetProps } from '../registry'
import { LAST_TRACK_KEY, sanitizeLastTrack, toLastTrack, type LastTrack } from './lastTrack'

const SAMPLE = {
  key: 'sample',
  title: 'Midnight City',
  artist: 'M83',
  album: '',
  artwork: null,
  playing: false,
  since: 0,
  position: 74,
  at: 0,
  rate: 1,
  duration: 243,
  live: false,
  video: false,
  actions: { prev: true, next: true, seek: true },
  queue: [],
  tabId: 0,
  frameId: 0,
  windowId: 0,
  url: 'https://music.example.com',
  muted: false,
} satisfies MediaSession

function useLastTrack(session: MediaSession | null, preview: boolean): LastTrack | null {
  const [last, setLast] = useState<LastTrack | null>(null)

  useEffect(() => {
    if (preview) return
    void storageGet([LAST_TRACK_KEY]).then((items) => setLast(sanitizeLastTrack(items[LAST_TRACK_KEY])))
    return onExternalChange((items) => LAST_TRACK_KEY in items && setLast(sanitizeLastTrack(items[LAST_TRACK_KEY])))
  }, [preview])

  // Saved when the track changes, not on every position update of the same one.
  const title = session?.title
  const url = session?.url
  const tabId = session?.tabId
  useEffect(() => {
    if (preview || !session) return
    const track = toLastTrack(session, Date.now())
    setLast(track)
    void storageSet({ [LAST_TRACK_KEY]: track })
  }, [preview, title, url, tabId])

  return last
}

async function reopen(track: LastTrack) {
  if (!isExtension) return void window.open(track.url, '_blank', 'noopener')
  // Tab ids are reused across restarts, so focus the tab only if it still shows the track's page.
  const tab = await chrome.tabs.get(track.tabId).catch(() => null)
  if (tab?.url !== track.url) return void chrome.tabs.create({ url: track.url })
  await chrome.tabs.update(track.tabId, { active: true })
  await chrome.windows.update(tab.windowId, { focused: true }).catch(() => {})
}

export function MusicWidget({ size, preview }: WidgetProps<'music'>) {
  useEffect(() => (preview ? undefined : watchMedia()), [preview])
  const access = useMedia((s) => s.access)
  const live = useMedia(currentSession)
  const session = preview ? SAMPLE : live
  const last = useLastTrack(preview ? null : live, Boolean(preview))

  if (!preview && access === false) {
    return (
      <div className="music music-idle" data-size={size}>
        <Music className="music-glyph" strokeWidth={1.8} aria-hidden />
        <div className="np-artist">Show what’s playing</div>
        <button type="button" data-no-drag className="btn btn-primary" onClick={() => void requestAccess()}>
          Allow Access
        </button>
      </div>
    )
  }

  if (session) {
    return (
      <div className="music" data-size={size}>
        <div className="music-head">
          <Artwork key={session.artwork ?? session.url} session={session} />
          <Meta session={session} />
          <Bars playing={session.playing} />
        </div>
        {size === 'medium' && (session.live ? <div className="np-live">Live</div> : session.duration > 0 && <Progress session={session} />)}
        <div data-no-drag className="music-transport">
          <Transport session={session} compact={size === 'small'} />
        </div>
      </div>
    )
  }

  if (last) {
    const host = hostOf(last.url)
    return (
      <button type="button" className="music music-idle music-last" data-size={size} onClick={() => void reopen(last)}>
        <span className="music-head">
          <span className="np-art">
            {last.artwork ? <img src={last.artwork} alt="" draggable={false} /> : <span className="np-art-fallback" style={monogramStyle(host)} />}
          </span>
          <span className="np-meta">
            <span className="np-title block">{last.title || host}</span>
            <span className="np-artist block">{last.artist || host}</span>
          </span>
        </span>
        <span className="music-state">Not Playing</span>
      </button>
    )
  }

  return (
    <div className="music music-idle" data-size={size}>
      <Music className="music-glyph" strokeWidth={1.8} aria-hidden />
      <div className="np-title">Not Playing</div>
    </div>
  )
}
