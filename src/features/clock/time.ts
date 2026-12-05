import { useEffect, useState } from 'react'

export const CITIES: Record<string, { name: string; tz: string }> = {
  honolulu: { name: 'Honolulu', tz: 'Pacific/Honolulu' },
  cupertino: { name: 'Cupertino', tz: 'America/Los_Angeles' },
  denver: { name: 'Denver', tz: 'America/Denver' },
  chicago: { name: 'Chicago', tz: 'America/Chicago' },
  'mexico-city': { name: 'Mexico City', tz: 'America/Mexico_City' },
  'new-york': { name: 'New York', tz: 'America/New_York' },
  toronto: { name: 'Toronto', tz: 'America/Toronto' },
  'sao-paulo': { name: 'São Paulo', tz: 'America/Sao_Paulo' },
  london: { name: 'London', tz: 'Europe/London' },
  lagos: { name: 'Lagos', tz: 'Africa/Lagos' },
  paris: { name: 'Paris', tz: 'Europe/Paris' },
  berlin: { name: 'Berlin', tz: 'Europe/Berlin' },
  madrid: { name: 'Madrid', tz: 'Europe/Madrid' },
  'cape-town': { name: 'Cape Town', tz: 'Africa/Johannesburg' },
  cairo: { name: 'Cairo', tz: 'Africa/Cairo' },
  istanbul: { name: 'Istanbul', tz: 'Europe/Istanbul' },
  moscow: { name: 'Moscow', tz: 'Europe/Moscow' },
  dubai: { name: 'Dubai', tz: 'Asia/Dubai' },
  delhi: { name: 'New Delhi', tz: 'Asia/Kolkata' },
  dhaka: { name: 'Dhaka', tz: 'Asia/Dhaka' },
  bangkok: { name: 'Bangkok', tz: 'Asia/Bangkok' },
  singapore: { name: 'Singapore', tz: 'Asia/Singapore' },
  'hong-kong': { name: 'Hong Kong', tz: 'Asia/Hong_Kong' },
  shanghai: { name: 'Shanghai', tz: 'Asia/Shanghai' },
  seoul: { name: 'Seoul', tz: 'Asia/Seoul' },
  tokyo: { name: 'Tokyo', tz: 'Asia/Tokyo' },
  sydney: { name: 'Sydney', tz: 'Australia/Sydney' },
  auckland: { name: 'Auckland', tz: 'Pacific/Auckland' },
}

const DEFAULT_CITIES = ['cupertino', 'tokyo', 'sydney', 'paris']

/** The four world-clock cities, with unknown ids replaced by the defaults. */
export function cityList(value: string): string[] {
  const ids = value.split(',')
  return DEFAULT_CITIES.map((fallback, i) => (ids[i] && ids[i] in CITIES ? ids[i] : fallback))
}

/** The current time, updated on each second (or minute) boundary while the page is visible. */
export function useNow(everySecond: boolean): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const step = everySecond ? 1000 : 60_000
    let timer = 0
    const tick = () => {
      clearTimeout(timer)
      if (document.hidden) return
      const date = new Date()
      setNow(date)
      // Wake just after the next boundary, so the display changes exactly on it.
      timer = window.setTimeout(tick, step - (date.getTime() % step) + 15)
    }
    tick()
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [everySecond])
  return now
}

const formatters = new Map<string, Intl.DateTimeFormat>()

function formatter(options: Intl.DateTimeFormatOptions, locale?: string): Intl.DateTimeFormat {
  const key = JSON.stringify([locale, options])
  let result = formatters.get(key)
  if (!result) {
    result = new Intl.DateTimeFormat(locale, options)
    formatters.set(key, result)
  }
  return result
}

export function format(date: Date, options: Intl.DateTimeFormatOptions, locale?: string): string {
  return formatter(options, locale).format(date)
}

export const pad2 = (n: number) => String(n).padStart(2, '0')

export function hourText(hours: number, hour24: boolean, padded = hour24): string {
  const value = hour24 ? hours : hours % 12 || 12
  return padded ? pad2(value) : String(value)
}

/** Wall-clock time in another zone, with its day and offset relative to this device. */
export function inZone(date: Date, timeZone: string) {
  const parts: Record<string, number> = {}
  const options = { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' } as const
  for (const { type, value } of formatter(options, 'en-US').formatToParts(date)) {
    if (type !== 'literal') parts[type] = Number(value)
  }
  const { year = 0, month = 1, day = 1, minute = 0, second = 0 } = parts
  const hour = (parts.hour ?? 0) % 24
  const there = Date.UTC(year, month - 1, day, hour, minute, second)
  const here = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds())
  const dayDiff = Math.round((Date.UTC(year, month - 1, day) - Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())) / 86_400_000)
  return { h: hour, m: minute, s: second, dayDiff, offset: Math.round((there - here) / 60_000) }
}
