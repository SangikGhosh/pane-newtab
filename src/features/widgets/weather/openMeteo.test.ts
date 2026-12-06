import { describe, expect, it } from 'vitest'
import forecastJson from './fixtures/forecast.json'
import geocodingJson from './fixtures/geocoding.json'
import { forecastUrl, parseForecast, parsePlaces, weatherInfo } from './openMeteo'

describe('forecastUrl', () => {
  it('asks Open-Meteo for the current, hourly and daily data in the chosen unit', () => {
    const url = new URL(forecastUrl(52.52, 13.41, 'f'))
    expect(url.origin + url.pathname).toBe('https://api.open-meteo.com/v1/forecast')
    expect(url.searchParams.get('latitude')).toBe('52.52')
    expect(url.searchParams.get('longitude')).toBe('13.41')
    expect(url.searchParams.get('current')).toBe('temperature_2m,weather_code,is_day')
    expect(url.searchParams.get('forecast_days')).toBe('6')
    expect(url.searchParams.get('temperature_unit')).toBe('fahrenheit')
    expect(new URL(forecastUrl(0, 0, 'c')).searchParams.get('temperature_unit')).toBe('celsius')
  })
})

describe('parseForecast', () => {
  const forecast = parseForecast(forecastJson)

  it("reads the current conditions and today's range from a real response", () => {
    expect(forecast?.now).toEqual({ temp: forecastJson.current.temperature_2m, code: forecastJson.current.weather_code, isDay: true })
    expect(forecast?.today).toEqual({ high: forecastJson.daily.temperature_2m_max[0], low: forecastJson.daily.temperature_2m_min[0] })
    expect(forecast?.days).toHaveLength(6)
  })

  it('starts the hours at the current hour and holds 6', () => {
    expect(forecast?.hours).toHaveLength(6)
    expect(forecast?.hours[0]?.time).toBe(`${forecastJson.current.time.slice(0, 13)}:00`)
  })

  it('returns null for a malformed payload', () => {
    expect(parseForecast({})).toBeNull()
    expect(parseForecast(null)).toBeNull()
    expect(parseForecast({ ...forecastJson, current: undefined })).toBeNull()
  })
})

describe('parsePlaces', () => {
  it('reads name, region, country and coordinates', () => {
    expect(parsePlaces(geocodingJson)[0]).toEqual({ name: 'Berlin', admin: 'State of Berlin', country: 'Germany', lat: 52.52437, lon: 13.41053 })
  })

  it('returns no places for a response without results', () => {
    expect(parsePlaces({})).toEqual([])
    expect(parsePlaces(null)).toEqual([])
  })
})

describe('weatherInfo', () => {
  it('maps weather codes to labels', () => {
    expect(weatherInfo(0, true).label).toBe('Clear')
    expect(weatherInfo(2, true).label).toBe('Partly cloudy')
    expect(weatherInfo(61, true).label).toBe('Rain')
    expect(weatherInfo(95, true).label).toBe('Thunderstorm')
  })

  it('uses a moon for a clear night', () => {
    expect(weatherInfo(0, false).icon).not.toBe(weatherInfo(0, true).icon)
  })
})
