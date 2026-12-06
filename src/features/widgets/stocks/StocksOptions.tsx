import { Plus, Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useWidgets } from '../../../state/widgets'
import type { WidgetProps } from '../registry'
import { useStocksAccess } from './StocksAccess'
import { requestStocksAccess, searchSymbols, type SymbolMatch } from './yahoo'

const MAX_SYMBOLS = 4

export function StocksOptions({ widget }: WidgetProps<'stocks'>) {
  const access = useStocksAccess()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SymbolMatch[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const { symbols } = widget.config

  const setSymbols = (next: string[]) => useWidgets.getState().update(widget.id, { config: { symbols: next } })

  useEffect(() => {
    const text = query.trim()
    if (!access || text.length < 1) {
      setResults([])
      setMessage(null)
      return
    }
    let cancelled = false
    const timer = window.setTimeout(() => {
      searchSymbols(text)
        .then((matches) => {
          if (cancelled) return
          setResults(matches)
          setMessage(matches.length ? null : 'No matching symbol')
        })
        .catch(() => !cancelled && setMessage('Search failed. Check your connection.'))
    }, 300)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query, access])

  if (access === false) {
    return (
      <button type="button" className="ask-option" data-no-drag onClick={() => void requestStocksAccess()}>
        Allow Yahoo Finance
      </button>
    )
  }

  const full = symbols.length >= MAX_SYMBOLS

  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-0.5" aria-label="Symbols">
        {symbols.map((symbol) => (
          <li key={symbol} className="flex items-center justify-between text-[13px]">
            <span className="px-2">{symbol}</span>
            <button
              type="button"
              className="btn btn-icon btn-quiet"
              aria-label={`Remove ${symbol}`}
              data-no-drag
              disabled={symbols.length === 1}
              onClick={() => setSymbols(symbols.filter((s) => s !== symbol))}
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <p className="text-[12px] text-secondary">The small widget shows the first symbol; the medium one up to {MAX_SYMBOLS}.</p>
      <label className="relative flex items-center">
        <Search className="pointer-events-none absolute left-2.5 size-3.5 text-secondary" aria-hidden />
        <input
          className="field pl-8"
          type="search"
          placeholder={full ? 'Remove a symbol to add another' : 'Search for a company or symbol'}
          aria-label="Search for a company or symbol"
          data-no-drag
          disabled={full}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {!full && results.length > 0 && (
        <ul className="flex flex-col gap-0.5" aria-label="Matches">
          {results.map(({ symbol, name, exchange }) => (
            <li key={symbol}>
              <button
                type="button"
                className="ask-option w-full text-left"
                data-no-drag
                disabled={symbols.some((s) => s.toUpperCase() === symbol.toUpperCase())}
                onClick={() => {
                  setSymbols([...symbols, symbol])
                  setQuery('')
                }}
              >
                <Plus className="size-3.5 shrink-0" aria-hidden />
                <span className="min-w-0 truncate">
                  {symbol} · {name}
                  {exchange && <span className="text-secondary"> · {exchange}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {message && (
        <p className="text-[12px] text-secondary" role="status">
          {message}
        </p>
      )}
    </div>
  )
}
