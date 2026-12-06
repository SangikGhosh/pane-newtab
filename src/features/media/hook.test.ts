import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import hook from '../../../public/media/hook.js?raw'

// Runs the real page script against the little of the DOM and media session it touches.
class FakeMediaSession {
  setActionHandler() {}
  setPositionState() {}
}

class FakeMedia extends EventTarget {
  paused = false
  ended = false
  muted = false
  volume = 1
  duration = 225
  currentTime = 72
  playbackRate = 1
  readyState = 4
  currentSrc = 'blob:track'
  isConnected = true
  play() {
    this.paused = false
    return Promise.resolve()
  }
}

function load() {
  const el = new FakeMedia()
  const session = new FakeMediaSession() as unknown as MediaSession
  const document = Object.assign(new EventTarget(), {
    baseURI: 'https://music.youtube.com/',
    querySelectorAll: (selector: string) => (selector === 'audio, video' ? [el] : []),
  })
  vi.stubGlobal('window', {})
  vi.stubGlobal('navigator', { mediaSession: session })
  vi.stubGlobal('MediaSession', FakeMediaSession)
  vi.stubGlobal('HTMLMediaElement', FakeMedia)
  vi.stubGlobal('HTMLVideoElement', class {})
  vi.stubGlobal('document', document)
  vi.stubGlobal('location', { hostname: 'music.youtube.com' })
  const states: { playing: boolean; position: number }[] = []
  document.addEventListener('pane:media-state', (event) => states.push(JSON.parse((event as CustomEvent<string>).detail)))
  new Function(hook)()
  const command = (detail: object) => document.dispatchEvent(new CustomEvent('pane:media-command', { detail: JSON.stringify(detail) }))
  const pause = () => {
    el.paused = true
    el.dispatchEvent(new Event('pause'))
    vi.advanceTimersByTime(100)
  }
  return { el, session, states, command, pause }
}

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('pausing reports where playback stopped, not the last position the page gave its media session', () => {
  const { el, session, states, pause } = load()
  // The page sets its position once, at 1:12, then plays on without updating it.
  session.setPositionState({ duration: 225, playbackRate: 1, position: 72 })
  vi.advanceTimersByTime(37_000)
  el.currentTime = 109
  pause()
  expect(states.at(-1)).toMatchObject({ playing: false, position: 109 })

  vi.advanceTimersByTime(5_000)
  el.dispatchEvent(new Event('volumechange'))
  vi.advanceTimersByTime(100)
  expect(states.at(-1)).toMatchObject({ playing: false, position: 109 })
})

test('a seek while paused moves the reported position', () => {
  const { el, session, states, command, pause } = load()
  session.setActionHandler('seekto', (details) => {
    el.currentTime = details.seekTime ?? 0
    el.dispatchEvent(new Event('seeked'))
  })
  session.setPositionState({ duration: 225, playbackRate: 1, position: 72 })
  pause()
  command({ action: 'seekto', time: 30 })
  vi.advanceTimersByTime(100)
  expect(states.at(-1)).toMatchObject({ playing: false, position: 30 })
})
