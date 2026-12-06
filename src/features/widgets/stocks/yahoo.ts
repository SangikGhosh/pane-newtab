import { isExtension } from '../../../lib/env'

export const YAHOO_ORIGIN = 'https://query1.finance.yahoo.com/*'
export const STOCKS_MAX_AGE_MS = 5 * 60_000

export interface Quote {
  symbol: string
  name: string
  price: number
  change: number
  changePct: number
  currency: string
  points: number[]
  marketOpen: boolean
}

export interface SymbolMatch {
  symbol: string
  name: string
  exchange: string
}

const BASE = 'https://query1.finance.yahoo.com'

export const chartUrl = (symbol: string) => `${BASE}/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=5m`
export const searchUrl = (query: string) => `${BASE}/v1/finance/search?q=${encodeURIComponent(query)}&quotesCount=6&newsCount=0`

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const text = (value: unknown) => (typeof value === 'string' ? value : '')

/** Reads one Yahoo chart response; null when it does not have the expected shape. */
export function parseChart(json: unknown): Quote | null {
  if (!isRecord(json) || !isRecord(json.chart) || !Array.isArray(json.chart.result)) return null
  const result: unknown = json.chart.result[0]
  if (!isRecord(result) || !isRecord(result.meta)) return null
  const { meta } = result
  const symbol = text(meta.symbol)
  const { regularMarketPrice: price, chartPreviousClose: previous } = meta
  if (!symbol || !finite(price) || !finite(previous) || previous === 0) return null

  const quotes: unknown = isRecord(result.indicators) && Array.isArray(result.indicators.quote) ? result.indicators.quote[0] : null
  const closes: unknown[] = isRecord(quotes) && Array.isArray(quotes.close) ? quotes.close : []
  const regular = isRecord(meta.currentTradingPeriod) && isRecord(meta.currentTradingPeriod.regular) ? meta.currentTradingPeriod.regular : null
  const time = meta.regularMarketTime
  const change = price - previous

  return {
    symbol,
    name: text(meta.longName) || text(meta.shortName) || symbol,
    price,
    change,
    changePct: (change / previous) * 100,
    currency: text(meta.currency),
    points: closes.filter(finite),
    marketOpen: Boolean(regular && finite(time) && finite(regular.start) && finite(regular.end) && time >= regular.start && time < regular.end),
  }
}

export function parseSymbolSearch(json: unknown): SymbolMatch[] {
  if (!isRecord(json) || !Array.isArray(json.quotes)) return []
  return json.quotes.flatMap((item: unknown) => {
    const symbol = isRecord(item) ? text(item.symbol) : ''
    if (!isRecord(item) || !symbol || item.isYahooFinance === false) return []
    return [{ symbol, name: text(item.longname) || text(item.shortname) || symbol, exchange: text(item.exchDisp) || text(item.exchange) }]
  })
}

export async function hasStocksAccess(): Promise<boolean> {
  return isExtension && (await chrome.permissions.contains({ origins: [YAHOO_ORIGIN] }).catch(() => false))
}

/** Must be called straight from a click: Chrome asks only in response to one. */
export async function requestStocksAccess(): Promise<boolean> {
  return chrome.permissions.request({ origins: [YAHOO_ORIGIN] }).catch(() => false)
}

export async function loadQuote(symbol: string): Promise<Quote> {
  const response = await fetch(chartUrl(symbol))
  const quote = response.ok ? parseChart(await response.json().catch(() => null)) : null
  if (!quote) throw new Error('Quote unavailable')
  return quote
}

export async function searchSymbols(query: string): Promise<SymbolMatch[]> {
  const response = await fetch(searchUrl(query))
  if (!response.ok) throw new Error('Search failed')
  return parseSymbolSearch(await response.json().catch(() => null))
}
