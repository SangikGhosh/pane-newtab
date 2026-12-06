import type { AskProvider } from '../defs'

export const PROVIDERS: Record<AskProvider, { name: string; home: string; query?: (q: string) => string }> = {
  chatgpt: { name: 'ChatGPT', home: 'https://chatgpt.com/', query: (q) => `https://chatgpt.com/?q=${q}` },
  gemini: { name: 'Gemini', home: 'https://gemini.google.com/app' },
  claude: { name: 'Claude', home: 'https://claude.ai/new', query: (q) => `https://claude.ai/new?q=${q}` },
  perplexity: { name: 'Perplexity', home: 'https://www.perplexity.ai/', query: (q) => `https://www.perplexity.ai/search?q=${q}` },
  grok: { name: 'Grok', home: 'https://grok.com/', query: (q) => `https://grok.com/?q=${q}` },
  copilot: { name: 'Copilot', home: 'https://copilot.microsoft.com/', query: (q) => `https://copilot.microsoft.com/?q=${q}` },
  deepseek: { name: 'DeepSeek', home: 'https://chat.deepseek.com/' },
}

/** Where a question goes; `copy` means the provider cannot take it in the URL, so it must be pasted. */
export function askTarget(provider: AskProvider, question: string): { url: string; copy: boolean } {
  const { home, query } = PROVIDERS[provider]
  if (!question) return { url: home, copy: false }
  return query ? { url: query(encodeURIComponent(question)), copy: false } : { url: home, copy: true }
}
