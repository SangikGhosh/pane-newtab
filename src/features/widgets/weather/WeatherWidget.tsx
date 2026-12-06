import { useRemote } from '../../../lib/remote'
import { useSettings } from '../../../state/settings'
import { useUI } from '../../../state/ui'
import { format } from '../../clock/time'
import type { WidgetProps } from '../registry'
import { WEATHER_MAX_AGE_MS, forecastUrl, parseForecast, weatherInfo, type Forecast } from './openMeteo'

const locale = navigator.language

const SAMPLE: Forecast = {
  now: { temp: 18, code: 2, isDay: true },
  today: { high: 21, low: 11 },
  hours: [14, 16, 17, 17, 15, 13].map((temp, i) => ({ time: `2026-01-05T${13 + i}:00`, temp, code: i < 3 ? 2 : i < 5 ? 3 : 61 })),
  days: [21, 19, 17, 20, 22, 18].map((high, i) => ({ date: `2026-01-0${5 + i}`, high, low: high - 8, code: [2, 3, 61, 0, 1, 3][i] ?? 0 })),
}

async function loadForecast(lat: number, lon: number, units: 'c' | 'f'): Promise<Forecast> {
  const response = await fetch(forecastUrl(lat, lon, units))
  const forecast = response.ok ? parseForecast(await response.json()) : null
  if (!forecast) throw new Error('Weather unavailable')
  return forecast
}

const degrees = (value: number) => `${Math.round(value)}°`

export function WeatherWidget({ widget, size, preview }: WidgetProps<'weather'>) {
  const units = useSettings((s) => s.settings.widgets.units)
  const place = widget.config.place
  const key = preview || !place ? null : `weather:${place.lat},${place.lon},${units}`
  const { data, error, at } = useRemote(key, WEATHER_MAX_AGE_MS, () =>
    place ? loadForecast(place.lat, place.lon, units) : Promise.reject(new Error('No place')),
  )
  const forecast = preview ? SAMPLE : data

  if (!place && !preview) {
    return (
      <div className="wx wx-empty" data-size={size}>
        <button type="button" className="wx-choose" data-no-drag onClick={() => useUI.getState().openWidgetOptions(widget.id)}>
          Choose a city
        </button>
      </div>
    )
  }

  if (!forecast) {
    return (
      <div className="wx wx-empty" data-size={size} role="status">
        <span className="wx-note">{error ? 'Weather unavailable' : 'Loading…'}</span>
      </div>
    )
  }

  const name = place?.name ?? 'Berlin'
  const { label, icon: Icon } = weatherInfo(forecast.now.code, forecast.now.isDay)
  const note = error !== null && at !== null ? `Updated ${format(new Date(at), { hour: 'numeric', minute: '2-digit' }, locale)}` : label
  const hours = forecast.hours.slice(0, size === 'medium' ? 5 : 6)

  return (
    <div className="wx" data-size={size} role="group" aria-label={`Weather in ${name}: ${degrees(forecast.now.temp)}, ${label}`}>
      <div className="wx-now" aria-hidden>
        <div className="wx-place">{name}</div>
        <div className="wx-temp">
          <span>{degrees(forecast.now.temp)}</span>
          <Icon className="wx-icon" />
        </div>
        <div className="wx-note">{note}</div>
        <div className="wx-range">
          H:{degrees(forecast.today.high)} L:{degrees(forecast.today.low)}
        </div>
      </div>
      {size !== 'small' && (
        <div className="wx-hours" aria-hidden>
          {hours.map((hour, i) => {
            const HourIcon = weatherInfo(hour.code, true).icon
            return (
              <div key={hour.time} className="wx-hour">
                <span>{i === 0 ? 'Now' : format(new Date(hour.time), { hour: 'numeric' }, locale)}</span>
                <HourIcon />
                <span>{degrees(hour.temp)}</span>
              </div>
            )
          })}
        </div>
      )}
      {size === 'large' && (
        <ul className="wx-days" aria-hidden>
          {forecast.days.slice(0, 5).map((day, i) => {
            const DayIcon = weatherInfo(day.code, true).icon
            return (
              <li key={day.date}>
                <span className="wx-day">{i === 0 ? 'Today' : format(new Date(`${day.date}T00:00`), { weekday: 'short' }, locale)}</span>
                <DayIcon />
                <span className="wx-low">{degrees(day.low)}</span>
                <span>{degrees(day.high)}</span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
