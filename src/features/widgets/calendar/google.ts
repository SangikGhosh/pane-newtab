import { useEffect, useState } from 'react'
import { isExtension } from '../../../lib/env'
import { onExternalChange, storageGet, storageRemoveWhere, storageSet } from '../../../lib/storage'
import type { CalEvent } from './month'

export const SCOPE = 'https://www.googleapis.com/auth/calendar.readonly'
const API = 'https://www.googleapis.com/calendar/v3'
const ITEM = 'gcal'
const TOKEN_ITEM = 'gcalToken'
const CACHE_PREFIX = 'cache:gcal:'
const EXPIRY_MARGIN_MS = 60_000

export interface GcalState {
  clientId: string
  connected: boolean
  /** Google refused the token and a silent refresh failed, so the user has to sign in again. */
  reconnect: boolean
}

interface Token {
  token: string
  expiresAt: number
}

type Json = Record<string, unknown>

const isRecord = (value: unknown): value is Json => typeof value === 'object' && value !== null

export function authUrl(clientId: string, redirectUri: string, interactive: boolean): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'token',
    scope: SCOPE,
    prompt: interactive ? 'consent select_account' : 'none',
  })
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`
}

export function tokenFromRedirect(url: string): Token | null {
  let hash: string
  try {
    hash = new URL(url).hash.slice(1)
  } catch {
    return null
  }
  const params = new URLSearchParams(hash)
  const token = params.get('access_token')
  const expiresIn = Number(params.get('expires_in'))
  return token && expiresIn > 0 ? { token, expiresAt: Date.now() + expiresIn * 1000 } : null
}

/** The calendars ticked in Google Calendar, with their colours. */
export function parseCalendars(json: unknown): { id: string; color?: string }[] {
  if (!isRecord(json) || !Array.isArray(json.items)) return []
  return json.items.flatMap((item): { id: string; color?: string }[] =>
    isRecord(item) && item.selected === true && typeof item.id === 'string'
      ? [{ id: item.id, color: typeof item.backgroundColor === 'string' ? item.backgroundColor : undefined }]
      : [],
  )
}

/** Google gives an all-day event a bare date, which is a local day, not a UTC midnight. */
function eventTime(value: unknown): { date: Date; allDay: boolean } | null {
  if (!isRecord(value)) return null
  if (typeof value.dateTime === 'string') {
    const date = new Date(value.dateTime)
    return Number.isNaN(date.getTime()) ? null : { date, allDay: false }
  }
  const day = typeof value.date === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.date) : null
  return day ? { date: new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])), allDay: true } : null
}

export function parseEvents(json: unknown, calendarColor?: string): CalEvent[] {
  if (!isRecord(json) || !Array.isArray(json.items)) return []
  return json.items.flatMap((item): CalEvent[] => {
    if (!isRecord(item) || item.status === 'cancelled' || typeof item.id !== 'string') return []
    const start = eventTime(item.start)
    const end = eventTime(item.end)
    if (!start || !end) return []
    return [
      {
        id: item.id,
        title: typeof item.summary === 'string' && item.summary ? item.summary : '(No title)',
        start: start.date,
        end: end.date,
        allDay: start.allDay,
        color: calendarColor,
      },
    ]
  })
}

export async function loadGcal(): Promise<GcalState> {
  const stored = (await storageGet([ITEM]))[ITEM] as Partial<GcalState> | undefined
  return { clientId: stored?.clientId ?? '', connected: stored?.connected === true, reconnect: stored?.reconnect === true }
}

export function saveGcal(state: GcalState): Promise<void> {
  return storageSet({ [ITEM]: state })
}

export function useGcal(): GcalState | null {
  const [state, setState] = useState<GcalState | null>(null)
  useEffect(() => {
    void loadGcal().then(setState)
    return onExternalChange((changes) => {
      if (ITEM in changes) void loadGcal().then(setState)
    })
  }, [])
  return state
}

export const redirectUri = (): string => (isExtension ? chrome.identity.getRedirectURL() : '')

/** The access token lives in session storage only: it is not synced, exported or kept after the browser closes. */
export async function getToken(interactive: boolean): Promise<string | null> {
  if (!isExtension) return null
  const stored = (await chrome.storage.session.get(TOKEN_ITEM))[TOKEN_ITEM] as Token | undefined
  if (stored && stored.expiresAt - EXPIRY_MARGIN_MS > Date.now()) return stored.token
  const { clientId } = await loadGcal()
  if (!clientId) return null
  try {
    const redirect = await chrome.identity.launchWebAuthFlow({ url: authUrl(clientId, redirectUri(), interactive), interactive })
    const fresh = redirect ? tokenFromRedirect(redirect) : null
    if (!fresh) return null
    await chrome.storage.session.set({ [TOKEN_ITEM]: fresh })
    return fresh.token
  } catch {
    return null
  }
}

/** Drops a token Google refused, so the next `getToken` asks for a new one. */
export async function forgetToken(): Promise<void> {
  if (isExtension) await chrome.storage.session.remove(TOKEN_ITEM)
}

export async function connect(): Promise<void> {
  const state = await loadGcal()
  if (!state.clientId) throw new Error('Enter a client ID first.')
  await forgetToken()
  if (!(await getToken(true))) throw new Error('Could not connect to Google Calendar.')
  await storageRemoveWhere((key) => key.startsWith(CACHE_PREFIX) && key.endsWith(':failed'))
  await saveGcal({ ...state, connected: true, reconnect: false })
}

export async function disconnect(): Promise<void> {
  await forgetToken()
  await storageRemoveWhere((key) => key.startsWith(CACHE_PREFIX))
  await saveGcal({ ...(await loadGcal()), connected: false, reconnect: false })
}

async function fetchJson(url: string): Promise<unknown> {
  let token = await getToken(false)
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!token) break
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
    if (response.ok) return response.json()
    if (response.status !== 401) throw new Error(`Google Calendar answered ${response.status}`)
    await forgetToken()
    token = await getToken(false)
  }
  await saveGcal({ ...(await loadGcal()), reconnect: true })
  throw new Error('reconnect')
}

/** Events of every selected calendar in the month, in the form the cache can hold (times as numbers). */
export async function fetchMonth(year: number, month: number) {
  const timeMin = new Date(year, month, 1).toISOString()
  const timeMax = new Date(year, month + 1, 1).toISOString()
  const calendars = parseCalendars(await fetchJson(`${API}/users/me/calendarList?minAccessRole=reader`))
  const perCalendar = await Promise.all(
    calendars.map(async ({ id, color }) => {
      const query = new URLSearchParams({ timeMin, timeMax, singleEvents: 'true', orderBy: 'startTime', maxResults: '250' })
      const json = await fetchJson(`${API}/calendars/${encodeURIComponent(id)}/events?${query}`)
      return parseEvents(json, color).map((e) => ({ ...e, id: `${id}:${e.id}`, start: e.start.getTime(), end: e.end.getTime() }))
    }),
  )
  return perCalendar.flat()
}
