import { isExtension } from '../../lib/env'
import { probeImage } from '../../lib/image'
import type { ShortcutIcon } from '../../state/shortcuts'

/*
 * Icon resolution without a backend, best first:
 * 1. the site's apple-touch-icon (large, brand-drawn)
 * 2. the largest icon the site's HTML or web manifest declares (only with host access)
 * 3. Google's favicon service, which keeps icons up to 256px
 * 4. Chrome's local favicon cache via the _favicon API (offline, no request, but only 16–32px)
 * 5. the site's favicon.ico
 * 6. a generated monogram
 * Steps 4–5 are too small to draw sharply, so they are looked at again later like monograms.
 */

/** Smallest source that stays sharp at the largest inset icon on a 2x screen. */
const HD_MIN = 64

export function chromeFaviconUrl(pageUrl: string, size = 64): string | null {
  if (!isExtension) return null
  const url = new URL(chrome.runtime.getURL('/_favicon/'))
  url.searchParams.set('pageUrl', pageUrl)
  url.searchParams.set('size', String(size))
  return url.href
}

async function pixelSignature(src: string): Promise<string | null> {
  const probe = await probeImage(src)
  if (!probe) return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 16
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(probe.image, 0, 0, 16, 16)
  return Array.from(ctx.getImageData(0, 0, 16, 16).data, (v) => v >> 4).join('')
}

let genericSignature: Promise<string | null> | undefined

/** Chrome answers with a generic globe when it has no favicon; compare against that. */
async function hasChromeFavicon(pageUrl: string): Promise<boolean> {
  const src = chromeFaviconUrl(pageUrl)
  if (!src) return false
  genericSignature ??= pixelSignature(chromeFaviconUrl('https://unknown.pane.invalid/')!)
  const [generic, own] = await Promise.all([genericSignature, pixelSignature(src)])
  return own !== null && own !== generic
}

interface Declared {
  src: string
  size: number
  touch: boolean
}

/** Largest dimension in a sizes attribute ("16x16 32x32", "any"); SVGs scale freely. */
function declaredSize(sizes: string | null | undefined, src: string, type?: string | null): number {
  if (type === 'image/svg+xml' || /\.svg(\?|$)/i.test(src) || /\bany\b/i.test(sizes ?? '')) return 512
  return Math.max(0, ...Array.from((sizes ?? '').matchAll(/(\d+)x\d+/gi), (m) => Number(m[1])))
}

async function manifestIcons(href: string, signal: AbortSignal): Promise<Declared[]> {
  try {
    const manifest = (await (await fetch(href, { signal })).json()) as { icons?: { src?: string; sizes?: string; type?: string; purpose?: string }[] }
    return (manifest.icons ?? []).flatMap((icon) => {
      // Maskable icons carry a safe-zone margin meant to be cropped by the OS.
      if (!icon.src || (icon.purpose && !/\bany\b/.test(icon.purpose))) return []
      const src = new URL(icon.src, href).href
      return [{ src, size: declaredSize(icon.sizes, src, icon.type), touch: false }]
    })
  } catch {
    return []
  }
}

/** Every icon the page and its manifest declare, with its real size. Needs host access, so it is skipped without it. */
async function declaredIcons(pageUrl: string): Promise<Declared[]> {
  if (!isExtension || !(await chrome.permissions.contains({ origins: [`${new URL(pageUrl).origin}/*`] }))) return []
  try {
    const signal = AbortSignal.timeout(4000)
    const res = await fetch(pageUrl, { signal })
    const doc = new DOMParser().parseFromString(await res.text(), 'text/html')
    const base = res.url || pageUrl
    const declared: Declared[] = Array.from(doc.querySelectorAll<HTMLLinkElement>('link[rel][href]')).flatMap((link) => {
      const rel = link.getAttribute('rel')!.toLowerCase().split(/\s+/)
      const touch = rel.includes('apple-touch-icon') || rel.includes('apple-touch-icon-precomposed')
      if (!touch && !rel.includes('icon')) return []
      const src = new URL(link.getAttribute('href')!, base).href
      return [{ src, size: declaredSize(link.getAttribute('sizes'), src, link.getAttribute('type')), touch }]
    })
    const manifest = doc.querySelector('link[rel="manifest"][href]')?.getAttribute('href')
    if (manifest) declared.push(...(await manifestIcons(new URL(manifest, base).href, signal)))

    // Undeclared sizes are common, so probe each candidate and trust the larger of declared and real size.
    const probed = await Promise.all(
      declared.map(async (d) => {
        const probe = await probeImage(d.src)
        return probe ? { ...d, size: Math.max(d.size, probe.width) } : null
      }),
    )
    return probed.filter((d): d is Declared => d !== null).sort((a, b) => b.size - a.size)
  } catch {
    return []
  }
}

/** The largest icon the site declares. */
async function siteIcon(pageUrl: string): Promise<{ icon: ShortcutIcon; size: number } | null> {
  const [best] = await declaredIcons(pageUrl)
  if (!best) return null
  return { icon: best.touch ? { kind: 'touch', src: best.src } : { kind: 'favicon', src: best.src }, size: best.size }
}

const googleSrc = (pageUrl: string) =>
  `https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&size=256&url=${encodeURIComponent(new URL(pageUrl).origin)}`

/** Google's favicon service; with fallback_opts it answers with the largest size it holds. */
async function googleIcon(pageUrl: string): Promise<ShortcutIcon | null> {
  const src = googleSrc(pageUrl)
  const probe = await probeImage(src)
  return probe && probe.width >= HD_MIN ? { kind: 'favicon', src } : null
}

export async function resolveIcon(pageUrl: string): Promise<ShortcutIcon> {
  const origin = new URL(pageUrl).origin
  const touchSrc = `${origin}/apple-touch-icon.png`
  const [touch, site] = await Promise.all([probeImage(touchSrc), siteIcon(pageUrl)])
  if (touch && touch.width >= 96) return { kind: 'touch', src: touchSrc }
  if (site && site.size >= HD_MIN) return site.icon
  const google = await googleIcon(pageUrl)
  if (google) return google

  const checkedAt = Date.now()
  if (await hasChromeFavicon(pageUrl)) return { kind: 'chrome', checkedAt }
  const icoSrc = `${origin}/favicon.ico`
  if (await probeImage(icoSrc)) return { kind: 'favicon', src: icoSrc, checkedAt }
  return { kind: 'monogram', checkedAt }
}

/** Smallest square image also offered full-bleed, filling the tile instead of sitting on its plate. */
const FULL_MIN = 96

/**
 * Every icon found for the site, as the board would draw it, roughly best first and ending with the
 * monogram, for the shortcut editor to offer. A large square image comes both as a logo on the plate
 * and full-bleed.
 */
export async function iconCandidates(pageUrl: string): Promise<ShortcutIcon[]> {
  const origin = new URL(pageUrl).origin
  const touchSrcs = [`${origin}/apple-touch-icon.png`, `${origin}/apple-touch-icon-precomposed.png`]
  const icoSrc = `${origin}/favicon.ico`
  const [touches, declared, google, ico, cached] = await Promise.all([
    Promise.all(touchSrcs.map((src) => probeImage(src))),
    declaredIcons(pageUrl),
    probeImage(googleSrc(pageUrl)),
    probeImage(icoSrc),
    hasChromeFavicon(pageUrl),
  ])
  const list: ShortcutIcon[] = []
  const add = (icon: ShortcutIcon) => !list.some((other) => sameIcon(other, icon)) && list.push(icon)
  const image = (src: string, size: { width: number; height: number }, touch = false) => {
    if (!touch) add({ kind: 'favicon', src })
    if (touch || (size.width >= FULL_MIN && size.width === size.height)) add({ kind: 'touch', src })
  }

  touches.forEach((probe, i) => probe && image(touchSrcs[i]!, probe, true))
  for (const d of declared) image(d.src, { width: d.size, height: d.size }, d.touch)
  if (google && google.width >= HD_MIN) image(googleSrc(pageUrl), google)
  if (cached) add({ kind: 'chrome' })
  if (ico) add({ kind: 'favicon', src: icoSrc })
  add({ kind: 'monogram' })
  return list
}

/** The same image drawn the same way, whatever else is recorded with it. */
export function sameIcon(a: ShortcutIcon | undefined, b: ShortcutIcon | undefined): boolean {
  if (!a || !b || a.kind !== b.kind) return false
  if (a.kind === 'touch' || a.kind === 'favicon') return a.src === (b as typeof a).src
  if (a.kind === 'custom') return a.assetId === (b as typeof a).assetId
  return true
}

const RECHECK_MS = 3 * 24 * 60 * 60 * 1000

/** Low-resolution results (and icons saved before checkedAt existed) are looked up again every few days, unless the user chose them. */
export function needsResolve(icon: ShortcutIcon | undefined): boolean {
  if (!icon) return true
  if (icon.picked) return false
  const lowRes = icon.kind === 'monogram' || icon.kind === 'chrome' || (icon.kind === 'favicon' && icon.src.endsWith('/favicon.ico'))
  return lowRes && Date.now() - (icon.checkedAt ?? 0) > RECHECK_MS
}

/** Stable, harmonious colour per site for monograms. */
export function monogramStyle(seed: string): { background: string } {
  let hash = 0
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) | 0
  const hue = Math.abs(hash) % 360
  return {
    background: `linear-gradient(160deg, oklch(0.74 0.12 ${hue}), oklch(0.58 0.14 ${(hue + 18) % 360}))`,
  }
}
