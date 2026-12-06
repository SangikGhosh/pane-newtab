import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import calendarList from './fixtures/calendarList.json'
import eventsJson from './fixtures/events.json'
import { storageRemoveWhere } from '../../../lib/storage'
import { authUrl, loadGcal, parseCalendars, parseEvents, saveGcal, SCOPE, tokenFromRedirect } from './google'

const REDIRECT = 'https://abcdefghijklmnopabcdefghijklmnop.chromiumapp.org/'

describe('authUrl', () => {
  it('asks for a token with the client, redirect and read-only scope', () => {
    const url = new URL(authUrl('client-1.apps.googleusercontent.com', REDIRECT, true))
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth')
    expect(url.searchParams.get('client_id')).toBe('client-1.apps.googleusercontent.com')
    expect(url.searchParams.get('redirect_uri')).toBe(REDIRECT)
    expect(url.searchParams.get('response_type')).toBe('token')
    expect(url.searchParams.get('scope')).toBe(SCOPE)
    expect(authUrl('c', REDIRECT, true)).toContain(encodeURIComponent(REDIRECT))
  })

  it('shows the account chooser only when interactive and never when silent', () => {
    expect(new URL(authUrl('c', REDIRECT, true)).searchParams.get('prompt')).toBe('consent select_account')
    expect(new URL(authUrl('c', REDIRECT, false)).searchParams.get('prompt')).toBe('none')
  })
})

describe('tokenFromRedirect', () => {
  it('reads the token and its expiry from the fragment', () => {
    const before = Date.now()
    const result = tokenFromRedirect(`${REDIRECT}#access_token=ya29.token&token_type=Bearer&expires_in=3599&scope=x`)
    expect(result?.token).toBe('ya29.token')
    expect(result!.expiresAt).toBeGreaterThanOrEqual(before + 3599_000)
    expect(result!.expiresAt).toBeLessThanOrEqual(Date.now() + 3599_000)
  })

  it('is null for an error, a missing token or a bad URL', () => {
    expect(tokenFromRedirect(`${REDIRECT}#error=access_denied`)).toBeNull()
    expect(tokenFromRedirect(`${REDIRECT}#expires_in=3599`)).toBeNull()
    expect(tokenFromRedirect(REDIRECT)).toBeNull()
    expect(tokenFromRedirect('not a url')).toBeNull()
  })
})

describe('parseCalendars', () => {
  it('keeps only the calendars selected in Google Calendar, with their colour', () => {
    expect(parseCalendars(calendarList)).toEqual([
      { id: 'alex@example.com', color: '#9fe1e7' },
      { id: 'team@group.calendar.example.com', color: '#f83a22' },
    ])
  })

  it('is empty for a malformed payload', () => {
    expect(parseCalendars(null)).toEqual([])
    expect(parseCalendars({ items: 'x' })).toEqual([])
  })
})

describe('parseEvents', () => {
  const events = parseEvents(eventsJson, '#9fe1e7')

  it('skips cancelled events and events without times', () => {
    expect(events.map((e) => e.id)).toEqual(['evt-timed', 'evt-allday', 'evt-untitled'])
  })

  it('reads a timed event', () => {
    expect(events[0]).toEqual({
      id: 'evt-timed',
      title: 'Planning meeting',
      start: new Date('2026-12-07T09:30:00Z'),
      end: new Date('2026-12-07T10:15:00Z'),
      allDay: false,
      color: '#9fe1e7',
    })
  })

  it('reads an all-day event on local dates', () => {
    expect(events[1]).toMatchObject({ allDay: true, start: new Date(2026, 11, 10), end: new Date(2026, 11, 12) })
  })

  it('names an untitled event', () => {
    expect(events[2]?.title).toBe('(No title)')
  })

  it('is empty for a malformed payload', () => {
    expect(parseEvents(null)).toEqual([])
    expect(parseEvents({ items: 5 })).toEqual([])
    expect(parseEvents({ items: [null, 3, { status: 'confirmed' }] })).toEqual([])
  })
})

describe('gcal state and cache cleanup', () => {
  const PREFIX = 'pane:store:'
  let storage: Record<string, string>

  beforeEach(() => {
    storage = {}
    Object.defineProperties(storage, {
      getItem: { value: (k: string) => storage[k] ?? null },
      setItem: { value: (k: string, v: string) => void (storage[k] = v) },
      removeItem: { value: (k: string) => void delete storage[k] },
    })
    vi.stubGlobal('localStorage', storage)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('loads a missing record as signed out with no reconnect pending', async () => {
    expect(await loadGcal()).toEqual({ clientId: '', connected: false, reconnect: false })
  })

  it('round-trips the reconnect flag', async () => {
    await saveGcal({ clientId: 'c', connected: true, reconnect: true })
    expect(await loadGcal()).toEqual({ clientId: 'c', connected: true, reconnect: true })
  })

  it('removes only the keys the matcher accepts', async () => {
    for (const key of ['gcal', 'cache:gcal:2026-12', 'cache:gcal:2026-12:failed', 'cache:weather']) storage[PREFIX + key] = '1'
    await storageRemoveWhere((key) => key.startsWith('cache:gcal:') && key.endsWith(':failed'))
    expect(Object.keys(storage).sort()).toEqual([PREFIX + 'cache:gcal:2026-12', PREFIX + 'cache:weather', PREFIX + 'gcal'])
    await storageRemoveWhere((key) => key.startsWith('cache:gcal:'))
    expect(Object.keys(storage).sort()).toEqual([PREFIX + 'cache:weather', PREFIX + 'gcal'])
  })
})
