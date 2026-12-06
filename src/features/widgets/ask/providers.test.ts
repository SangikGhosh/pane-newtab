import { describe, expect, it } from 'vitest'
import { ASK_PROVIDERS } from '../defs'
import { askTarget, PROVIDERS } from './providers'

describe('askTarget', () => {
  it('encodes the question into the query parameter', () => {
    expect(askTarget('chatgpt', 'a b&c')).toEqual({ url: 'https://chatgpt.com/?q=a%20b%26c', copy: false })
    expect(askTarget('claude', 'hi').url).toBe('https://claude.ai/new?q=hi')
    expect(askTarget('perplexity', 'hi').url).toBe('https://www.perplexity.ai/search?q=hi')
    expect(askTarget('grok', 'hi').url).toBe('https://grok.com/?q=hi')
    expect(askTarget('copilot', 'hi').url).toBe('https://copilot.microsoft.com/?q=hi')
  })

  it('copies the question for providers without a query parameter', () => {
    expect(askTarget('gemini', 'hi')).toEqual({ url: 'https://gemini.google.com/app', copy: true })
    expect(askTarget('deepseek', 'hi')).toEqual({ url: 'https://chat.deepseek.com/', copy: true })
  })

  it('opens the home page without copying when the question is empty', () => {
    expect(askTarget('chatgpt', '')).toEqual({ url: 'https://chatgpt.com/', copy: false })
    expect(askTarget('gemini', '')).toEqual({ url: 'https://gemini.google.com/app', copy: false })
  })

  it('knows every provider', () => {
    for (const p of ASK_PROVIDERS) expect(PROVIDERS[p].name).toBeTruthy()
  })
})
