/* URL normalisation and naming for shortcuts and the search bar. */

const SCHEME = /^[a-z][a-z\d+.-]*:\/\//i
const HOST_PORT = /^[\w.-]+:\d{2,5}(\/|$)/
const FILE_LIKE_TLDS = new Set([
  'js', 'ts', 'tsx', 'jsx', 'json', 'txt', 'md', 'html', 'css', 'py', 'pdf', 'png', 'jpg', 'jpeg', 'gif', 'svg',
  'zip', 'exe', 'sh', 'yml', 'yaml', 'lock', 'log', 'csv', 'xml', 'toml', 'rb', 'java', 'cpp', 'mp4', 'mp3',
])
const TWO_LEVEL_SUFFIXES = new Set(['co.uk', 'org.uk', 'ac.uk', 'com.au', 'net.au', 'co.jp', 'co.in', 'com.br', 'co.nz', 'com.mx', 'co.kr', 'com.cn', 'com.tr'])
const BRAND_NAMES: Record<string, string> = {
  github: 'GitHub', gitlab: 'GitLab', youtube: 'YouTube', linkedin: 'LinkedIn', chatgpt: 'ChatGPT', openai: 'OpenAI',
  stackoverflow: 'Stack Overflow', paypal: 'PayPal', icloud: 'iCloud', whatsapp: 'WhatsApp', tiktok: 'TikTok',
  duckduckgo: 'DuckDuckGo', producthunt: 'Product Hunt', soundcloud: 'SoundCloud', wordpress: 'WordPress',
}
const GENERIC_SUBDOMAINS = new Set(['www', 'm', 'app', 'web', 'home', 'my', 'en', 'old', 'new'])

function isValidHost(hostname: string): boolean {
  if (hostname === 'localhost') return true
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) return true
  if (hostname.startsWith('[')) return true
  const tld = hostname.split('.').pop() ?? ''
  return hostname.includes('.') && /^[a-z]{2,24}$|^xn--[a-z\d-]+$/i.test(tld)
}

/** Returns a canonical http(s) URL, or null when the input is not a web address. */
export function normalizeUrl(input: string): string | null {
  let value = input.trim()
  if (!value || /\s/.test(value)) return null
  if (!SCHEME.test(value)) {
    // Reject other schemes (mailto:, javascript:) but keep host:port forms like localhost:3000.
    if (!HOST_PORT.test(value) && /^[a-z][a-z\d+.-]*:/i.test(value)) return null
    value = `https://${value}`
  }
  try {
    const url = new URL(value)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    if (!isValidHost(url.hostname)) return null
    return url.href
  } catch {
    return null
  }
}

/** Stricter than normalizeUrl: used to decide whether search text is meant as an address. */
export function looksLikeUrl(input: string): boolean {
  const value = input.trim()
  if (SCHEME.test(value)) return normalizeUrl(value) !== null
  if (/\s/.test(value) || !normalizeUrl(value)) return false
  const host = value.split(/[/:?#]/)[0] ?? ''
  if (host === 'localhost' || /^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return true
  const tld = host.split('.').pop()?.toLowerCase() ?? ''
  return !FILE_LIKE_TLDS.has(tld)
}

function capitalize(word: string): string {
  return BRAND_NAMES[word] ?? word.charAt(0).toUpperCase() + word.slice(1)
}

export function displayHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

/** "docs.google.com" → "Google Docs", "en.wikipedia.org" → "Wikipedia". */
export function nameFromUrl(url: string): string {
  let hostname: string
  try {
    hostname = new URL(url).hostname
  } catch {
    return url
  }
  if (hostname === 'localhost' || /^[\d.[\]:]+$/.test(hostname)) return hostname
  const labels = hostname.toLowerCase().split('.')
  const suffixLength = TWO_LEVEL_SUFFIXES.has(labels.slice(-2).join('.')) ? 2 : 1
  const domain = labels[labels.length - suffixLength - 1] ?? labels[0] ?? hostname
  const sub = labels.length - suffixLength - 2 >= 0 ? labels[labels.length - suffixLength - 2] : undefined
  const name = capitalize(domain)
  return sub && sub.length > 2 && !GENERIC_SUBDOMAINS.has(sub) ? `${name} ${capitalize(sub)}` : name
}
