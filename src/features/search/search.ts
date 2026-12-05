import { isExtension } from '../../lib/env'
import { looksLikeUrl, normalizeUrl } from '../../lib/url'
import type { Settings } from '../../state/settings'

export function navigate(url: string, newTab: boolean): void {
  if (newTab) window.open(url, '_blank', 'noopener')
  else location.assign(url)
}

/** Opens addresses directly; everything else goes to the browser's default engine. */
export function runSearch(query: string, options: Settings['search'], newTab: boolean): void {
  if (options.openUrls && looksLikeUrl(query)) return navigate(normalizeUrl(query)!, newTab)

  if (options.engine === 'custom' && options.customUrl.includes('%s')) {
    const url = normalizeUrl(options.customUrl.replace('%s', encodeURIComponent(query)))
    if (url) return navigate(url, newTab)
  }

  if (isExtension && chrome.search?.query) {
    void chrome.search.query({ text: query, disposition: newTab ? 'NEW_TAB' : 'CURRENT_TAB' })
    return
  }
  // Only reached on the Vite dev server, where the chrome.search API does not exist.
  navigate(`https://www.google.com/search?q=${encodeURIComponent(query)}`, newTab)
}
