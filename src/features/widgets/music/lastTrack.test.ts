import { describe, expect, it } from 'vitest'
import type { MediaSession } from '../../media/media'
import { sanitizeLastTrack, toLastTrack } from './lastTrack'

const track = { title: 'Song', artist: 'Band', artwork: 'https://x.test/a.png', url: 'https://x.test/watch', tabId: 4, at: 10 }

describe('toLastTrack', () => {
  it('copies what is needed to show and reopen the track', () => {
    const session = { ...track, key: '4:0', album: 'Album', playing: true, windowId: 1 } as unknown as MediaSession
    expect(toLastTrack(session, 99)).toEqual({ ...track, at: 99 })
  })
})

describe('sanitizeLastTrack', () => {
  it('keeps a valid track', () => {
    expect(sanitizeLastTrack(track)).toEqual(track)
  })

  it('accepts a missing artwork as null', () => {
    expect(sanitizeLastTrack({ ...track, artwork: undefined })?.artwork).toBeNull()
  })

  it('rejects anything else', () => {
    expect(sanitizeLastTrack({})).toBeNull()
    expect(sanitizeLastTrack(null)).toBeNull()
    expect(sanitizeLastTrack({ ...track, title: 3 })).toBeNull()
    expect(sanitizeLastTrack({ ...track, url: 'javascript:alert(1)' })).toBeNull()
    expect(sanitizeLastTrack({ ...track, url: 'chrome://settings' })).toBeNull()
    expect(sanitizeLastTrack({ ...track, tabId: 'x' })).toBeNull()
  })
})
