import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, Moon, Sun, type LucideIcon } from 'lucide-react'

export interface Forecast {
  now: { temp: number; code: number; isDay: boolean }
  today: { high: number; low: number }
  hours: { time: string; temp: number; code: number }[]
  days: { date: string; high: number; low: number; code: number }[]
}

export interface Place {
  name: string
  admin?: string
  country?: string
  lat: number
  lon: number
}

export const WEATHER_MAX_AGE_MS = 30 * 60_000
export const HOURS_SHOWN = 6

export const forecastUrl = (lat: number, lon: number, units: 'c' | 'f'): string =>
  `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
  '&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,weather_code' +
  '&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=6' +
  `&temperature_unit=${units === 'f' ? 'fahrenheit' : 'celsius'}`

export const geocodingUrl = (name: string): string =>
  `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=6&format=json`

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

const numbers = (value: unknown): number[] | null =>
  Array.isArray(value) && value.every((n) => typeof n === 'number') ? (value as number[]) : null

const strings = (value: unknown): string[] | null =>
  Array.isArray(value) && value.every((s) => typeof s === 'string') ? (value as string[]) : null

export function parseForecast(json: unknown): Forecast | null {
  if (!isRecord(json) || !isRecord(json.current) || !isRecord(json.hourly) || !isRecord(json.daily)) return null
  const { current, hourly, daily } = json
  const hourTimes = strings(hourly.time)
  const hourTemps = numbers(hourly.temperature_2m)
  const hourCodes = numbers(hourly.weather_code)
  const dates = strings(daily.time)
  const highs = numbers(daily.temperature_2m_max)
  const lows = numbers(daily.temperature_2m_min)
  const dayCodes = numbers(daily.weather_code)
  if (
    typeof current.time !== 'string' ||
    typeof current.temperature_2m !== 'number' ||
    typeof current.weather_code !== 'number' ||
    !hourTimes || !hourTemps || !hourCodes || !dates || !highs || !lows || !dayCodes
  )
    return null

  // Times are in the place's own timezone, so the current hour is read from the response, not the local clock.
  const currentHour = `${current.time.slice(0, 13)}:00`
  const start = Math.max(0, hourTimes.indexOf(currentHour))
  const hours = hourTimes.slice(start, start + HOURS_SHOWN).map((time, i) => ({
    time,
    temp: hourTemps[start + i] ?? 0,
    code: hourCodes[start + i] ?? 0,
  }))
  const days = dates.map((date, i) => ({ date, high: highs[i] ?? 0, low: lows[i] ?? 0, code: dayCodes[i] ?? 0 }))
  const today = days[0]
  if (!today || hours.length === 0) return null
  return {
    now: { temp: current.temperature_2m, code: current.weather_code, isDay: current.is_day !== 0 },
    today: { high: today.high, low: today.low },
    hours,
    days,
  }
}

export function parsePlaces(json: unknown): Place[] {
  if (!isRecord(json) || !Array.isArray(json.results)) return []
  return json.results.flatMap((r: unknown) => {
    if (!isRecord(r) || typeof r.name !== 'string' || typeof r.latitude !== 'number' || typeof r.longitude !== 'number') return []
    return [
      {
        name: r.name,
        admin: typeof r.admin1 === 'string' ? r.admin1 : undefined,
        country: typeof r.country === 'string' ? r.country : undefined,
        lat: r.latitude,
        lon: r.longitude,
      },
    ]
  })
}

/** WMO weather interpretation codes, as Open-Meteo returns them. */
export function weatherInfo(code: number, isDay: boolean): { label: string; icon: LucideIcon } {
  if (code === 0) return { label: 'Clear', icon: isDay ? Sun : Moon }
  if (code === 1) return { label: 'Mostly clear', icon: isDay ? CloudSun : CloudMoon }
  if (code === 2) return { label: 'Partly cloudy', icon: isDay ? CloudSun : CloudMoon }
  if (code === 3) return { label: 'Overcast', icon: Cloud }
  if (code === 45 || code === 48) return { label: 'Fog', icon: CloudFog }
  if (code >= 51 && code <= 57) return { label: 'Drizzle', icon: CloudDrizzle }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { label: code >= 80 ? 'Showers' : 'Rain', icon: CloudRain }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: 'Snow', icon: CloudSnow }
  if (code >= 95) return { label: 'Thunderstorm', icon: CloudLightning }
  return { label: 'Cloudy', icon: Cloud }
}
