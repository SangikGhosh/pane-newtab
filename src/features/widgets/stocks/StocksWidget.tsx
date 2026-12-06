import { useId, type CSSProperties } from 'react'
import { useRemote } from '../../../lib/remote'
import type { WidgetProps } from '../registry'
import { useStocksAccess } from './StocksAccess'
import { STOCKS_MAX_AGE_MS, loadQuote, requestStocksAccess, type Quote } from './yahoo'

const sample = (symbol: string, name: string, price: number, change: number, points: number[]): Quote => ({
  symbol,
  name,
  price,
  change,
  changePct: (change / (price - change)) * 100,
  currency: 'USD',
  points,
  marketOpen: true,
})

const SAMPLES: Quote[] = [
  sample('^DJI', 'Dow Jones Industrial Average', 44910.65, 145.45, [44790, 44822, 44801, 44880, 44902, 44911]),
  sample('AAPL', 'Apple Inc.', 271.4, -2.5, [273.5, 272.8, 272.4, 272.1, 271.9, 271.4]),
  sample('MSFT', 'Microsoft Corporation', 489.12, 3.8, [485.3, 486, 487.5, 487.1, 488.6, 489.12]),
  sample('TSLA', 'Tesla, Inc.', 402.7, -6.2, [409, 407.5, 405, 404.1, 403, 402.7]),
]

const number = new Intl.NumberFormat(navigator.language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const signed = (value: number) => `${value > 0 ? '+' : ''}${number.format(value)}`

/** The quote for one symbol, or sample data in a preview. Loads only once access is known to be granted. */
function useQuote(symbol: string, preview: boolean | undefined, access: boolean | null) {
  const key = preview || !access ? null : `stock:${symbol}`
  const { data, error } = useRemote(key, STOCKS_MAX_AGE_MS, () => loadQuote(symbol))
  return { quote: preview ? (SAMPLES.find((s) => s.symbol === symbol) ?? SAMPLES[0]!) : data, error }
}

function Sparkline({ points, up }: { points: number[]; up: boolean }) {
  const id = useId()
  if (points.length < 2) return <svg className="st-spark" aria-hidden />
  const min = Math.min(...points)
  const span = Math.max(...points) - min || 1
  const line = points.map((p, i) => `${((i / (points.length - 1)) * 100).toFixed(2)},${(28 - ((p - min) / span) * 26).toFixed(2)}`)
  return (
    <svg className="st-spark" data-up={up} viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.35" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,30 ${line.join(' ')} 100,30`} fill={`url(#${id})`} />
      <polyline points={line.join(' ')} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

function Status({ error, label }: { error: string | null; label: string }) {
  return (
    <div className="st-empty" role="status">
      {error ? 'Quote unavailable' : label}
    </div>
  )
}

function Tile({ symbol, preview, access }: { symbol: string; preview?: boolean; access: boolean | null }) {
  const { quote, error } = useQuote(symbol, preview, access)
  if (!quote) return <Status error={error} label="Loading…" />
  const up = quote.change >= 0
  const price = number.format(quote.price)
  return (
    <div className="st-tile" data-up={up} role="group" aria-label={`${quote.name}: ${price}, ${signed(quote.change)}`}>
      <div className="st-head" aria-hidden>
        <span className="st-symbol">{quote.symbol.replace('^', '')}</span>
        <span className="st-change">
          {up ? '▲' : '▼'} {number.format(Math.abs(quote.changePct))}%
        </span>
      </div>
      <div className="st-name" aria-hidden>
        {error ? 'Quote unavailable' : quote.name}
      </div>
      <Sparkline points={quote.points} up={up} />
      <div className="st-price" style={{ '--chars': price.length } as CSSProperties} aria-hidden>
        {price}
      </div>
      <div className="st-note" aria-hidden>
        {signed(quote.change)} {quote.marketOpen ? '' : '· At close'}
      </div>
    </div>
  )
}

function Row({ symbol, preview, access }: { symbol: string; preview?: boolean; access: boolean | null }) {
  const { quote, error } = useQuote(symbol, preview, access)
  if (!quote) {
    return (
      <li className="st-row st-row-empty">
        <span className="st-symbol">{symbol.replace('^', '')}</span>
        <span className="st-note">{error ? 'Quote unavailable' : 'Loading…'}</span>
      </li>
    )
  }
  const up = quote.change >= 0
  return (
    <li className="st-row" data-up={up} aria-label={`${quote.name}: ${number.format(quote.price)}, ${signed(quote.change)}`}>
      <div className="st-id" aria-hidden>
        <span className="st-symbol">{quote.symbol.replace('^', '')}</span>
        <span className="st-note">{quote.marketOpen ? quote.name : `${quote.name} · Closed`}</span>
      </div>
      <Sparkline points={quote.points} up={up} />
      <div className="st-figures" aria-hidden>
        <span className="st-price">{number.format(quote.price)}</span>
        <span className="st-change">
          {up ? '▲' : '▼'} {number.format(Math.abs(quote.changePct))}%
        </span>
      </div>
    </li>
  )
}

export function StocksWidget({ widget, size, preview }: WidgetProps<'stocks'>) {
  const access = useStocksAccess()
  const symbols = widget.config.symbols.length ? widget.config.symbols : SAMPLES.slice(0, 1).map((s) => s.symbol)

  if (!preview && access === false) {
    return (
      <div className="st st-empty" data-size={size}>
        <button type="button" className="st-allow" data-no-drag onClick={() => void requestStocksAccess()}>
          Allow Yahoo Finance
        </button>
      </div>
    )
  }

  if (size === 'small') {
    return (
      <div className="st" data-size={size}>
        <Tile symbol={symbols[0]!} preview={preview} access={access} />
      </div>
    )
  }

  const rows = preview ? SAMPLES.slice(0, 3).map((s) => s.symbol) : symbols
  return (
    <ul className="st st-rows" data-size={size}>
      {rows.map((symbol) => (
        <Row key={symbol} symbol={symbol} preview={preview} access={access} />
      ))}
    </ul>
  )
}
