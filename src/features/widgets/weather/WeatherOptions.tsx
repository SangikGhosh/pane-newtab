import { LocateFixed, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useWidgets } from '../../../state/widgets'
import type { WidgetProps } from '../registry'
import { geocodingUrl, parsePlaces, type Place } from './openMeteo'

const GEOLOCATION_ERRORS: Record<number, string> = {
  1: 'Location access was denied. Allow it for this page in the browser, or search for a city.',
  2: 'Your location could not be determined.',
  3: 'Finding your location took too long.',
}

const placeLabel = (place: Place) => [place.name, place.admin, place.country].filter(Boolean).join(', ')

export function WeatherOptions({ widget }: WidgetProps<'weather'>) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Place[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const current = widget.config.place

  const choose = ({ name, lat, lon }: { name: string; lat: number; lon: number }) =>
    useWidgets.getState().update(widget.id, { config: { place: { name, lat, lon } } })

  useEffect(() => {
    const name = query.trim()
    if (name.length < 2) {
      setResults([])
      setMessage(null)
      return
    }
    let cancelled = false
    const timer = window.setTimeout(() => {
      fetch(geocodingUrl(name))
        .then((response) => (response.ok ? response.json() : Promise.reject(new Error('Search failed'))))
        .then((json) => {
          if (cancelled) return
          const places = parsePlaces(json)
          setResults(places)
          setMessage(places.length ? null : 'No matching city')
        })
        .catch(() => !cancelled && setMessage('Search failed. Check your connection.'))
    }, 300)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query])

  const locate = () => {
    setMessage(null)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => choose({ name: 'My location', lat: coords.latitude, lon: coords.longitude }),
      (error) => setMessage(GEOLOCATION_ERRORS[error.code] ?? error.message),
    )
  }

  return (
    <div className="flex flex-col gap-2">
      {current && <div className="text-[12px] text-secondary">Showing {current.name}</div>}
      <label className="relative flex items-center">
        <Search className="pointer-events-none absolute left-2.5 size-3.5 text-secondary" aria-hidden />
        <input
          className="field pl-8"
          type="search"
          placeholder="Search for a city"
          aria-label="Search for a city"
          data-no-drag
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {results.length > 0 && (
        <ul className="flex flex-col gap-0.5" aria-label="Cities">
          {results.map((place) => (
            <li key={`${place.lat},${place.lon}`}>
              <button type="button" className="menu-option w-full text-left" data-no-drag onClick={() => choose(place)}>
                {placeLabel(place)}
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="menu-option" data-no-drag onClick={locate}>
        <LocateFixed className="size-4" aria-hidden />
        Use My Location
      </button>
      {message && (
        <p className="text-[12px] text-secondary" role="status">
          {message}
        </p>
      )}
    </div>
  )
}
