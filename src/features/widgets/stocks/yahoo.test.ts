import { describe, expect, it } from 'vitest'
import aaplJson from './fixtures/aapl.json'
import djiJson from './fixtures/dji.json'
import searchJson from './fixtures/search.json'
import { chartUrl, parseChart, parseSymbolSearch, searchUrl } from './yahoo'

describe('chartUrl', () => {
  it('encodes the symbol and asks for one day in five-minute steps', () => {
    expect(chartUrl('^DJI')).toBe('https://query1.finance.yahoo.com/v8/finance/chart/%5EDJI?range=1d&interval=5m')
  })
})

describe('searchUrl', () => {
  it('asks for six quotes and no news', () => {
    const url = new URL(searchUrl('apple inc'))
    expect(url.pathname).toBe('/v1/finance/search')
    expect(url.searchParams.get('q')).toBe('apple inc')
    expect(url.searchParams.get('quotesCount')).toBe('6')
    expect(url.searchParams.get('newsCount')).toBe('0')
  })
})

describe('parseChart', () => {
  it('reads the Dow Jones with a positive change', () => {
    const quote = parseChart(djiJson)!
    expect(quote.symbol).toBe('^DJI')
    expect(quote.name).toBe('Dow Jones Industrial Average')
    expect(quote.price).toBe(44910.65)
    expect(quote.change).toBeCloseTo(145.45)
    expect(quote.changePct).toBeCloseTo(0.3249, 3)
    expect(quote.currency).toBe('USD')
  })

  it('reads a negative change', () => {
    const quote = parseChart(aaplJson)!
    expect(quote.change).toBeCloseTo(-2.5)
    expect(quote.changePct).toBeLessThan(0)
  })

  it('drops null points', () => {
    expect(parseChart(djiJson)!.points).toEqual([44790.1, 44821.7, 44880.3, 44902.5, 44910.65])
  })

  it('is open while the last trade is inside the regular session, closed after it', () => {
    expect(parseChart(aaplJson)!.marketOpen).toBe(true)
    expect(parseChart(djiJson)!.marketOpen).toBe(false)
  })

  it('returns null for malformed payload', () => {
    expect(parseChart(null)).toBeNull()
    expect(parseChart({})).toBeNull()
    expect(parseChart({ chart: { result: null, error: { code: 'Not Found' } } })).toBeNull()
    expect(parseChart({ chart: { result: [{ meta: { symbol: 'X' } }] } })).toBeNull()
  })
})

describe('parseSymbolSearch', () => {
  it('lists symbol, name and exchange, skipping non-Yahoo entries', () => {
    expect(parseSymbolSearch(searchJson)).toEqual([
      { symbol: 'AAPL', name: 'Apple Inc.', exchange: 'NASDAQ' },
      { symbol: 'AAPL.MX', name: 'APPLE INC', exchange: 'Mexico' },
      { symbol: 'APLE', name: 'Apple Hospitality REIT, Inc.', exchange: 'NYSE' },
    ])
  })

  it('returns an empty list for malformed payload', () => {
    expect(parseSymbolSearch({ quotes: 'x' })).toEqual([])
    expect(parseSymbolSearch(null)).toEqual([])
  })
})
