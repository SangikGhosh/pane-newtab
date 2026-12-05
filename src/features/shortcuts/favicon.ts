import { isExtension } from '../../lib/env'
import { probeImage } from '../../lib/image'
import type { ShortcutIcon } from '../../state/shortcuts'

/*
 * Icon resolution without a backend, best first:
 * 1. the site's apple-touch-icon (large, brand-drawn)
 * 2. Chrome's local favicon cache via the _favicon API (offline, no request)
 * 3. the site's favicon.ico
 * 4. a generated monogram
 */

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

export async function resolveIcon(pageUrl: string): Promise<ShortcutIcon> {
  const origin = new URL(pageUrl).origin
  const touchSrc = `${origin}/apple-touch-icon.png`
  const [touch, cached] = await Promise.all([probeImage(touchSrc), hasChromeFavicon(pageUrl)])
  if (touch && touch.width >= 96) return { kind: 'touch', src: touchSrc }
  if (cached) return { kind: 'chrome' }
  const icoSrc = `${origin}/favicon.ico`
  if (await probeImage(icoSrc)) return { kind: 'favicon', src: icoSrc }
  return { kind: 'monogram', checkedAt: Date.now() }
}

const RECHECK_MS = 3 * 24 * 60 * 60 * 1000

export function needsResolve(icon: ShortcutIcon | undefined): boolean {
  return !icon || (icon.kind === 'monogram' && Date.now() - (icon.checkedAt ?? 0) > RECHECK_MS)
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
