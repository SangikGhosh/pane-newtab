import { storageGet, storageSet } from '../../lib/storage'
import type { WallpaperCredit } from '../../state/wallpapers'

/*
 * Wallpaper search through the official Unsplash and Pexels APIs. Both send CORS headers,
 * so no host permissions are needed. Each person uses their own free API key, which is kept
 * in local storage apart from the settings, so it never ends up in an exported backup.
 */

export type Provider = 'unsplash' | 'pexels'

export interface OnlinePhoto {
  id: string
  thumb: string
  /** Sized for a 4K screen. */
  full: string
  color: string
  alt: string
  credit: WallpaperCredit
  /** Unsplash asks for this endpoint to be called when a photo is used. */
  track?: string
}

export interface OnlinePage {
  photos: OnlinePhoto[]
  hasMore: boolean
}

export const PROVIDERS: Record<Provider, { name: string; keyUrl: string; keyName: string }> = {
  unsplash: { name: 'Unsplash', keyUrl: 'https://unsplash.com/oauth/applications', keyName: 'Access Key' },
  pexels: { name: 'Pexels', keyUrl: 'https://www.pexels.com/api/', keyName: 'API key' },
}

const ITEM = 'online'
const PER_PAGE = 24
const FULL_WIDTH = 3840
const THUMB_WIDTH = 640
// Unsplash's API guidelines ask for these on every link back to the site.
const UTM = 'utm_source=pane_new_tab&utm_medium=referral'

export interface OnlineState {
  provider: Provider
  keys: Partial<Record<Provider, string>>
}

export async function loadOnlineState(): Promise<OnlineState> {
  const stored = (await storageGet([ITEM]))[ITEM] as Partial<OnlineState> | undefined
  return {
    provider: stored?.provider === 'pexels' ? 'pexels' : 'unsplash',
    keys: { ...stored?.keys },
  }
}

export function saveOnlineState(state: OnlineState): Promise<void> {
  return storageSet({ [ITEM]: state })
}

export class OnlineError extends Error {
  constructor(
    message: string,
    readonly badKey = false,
  ) {
    super(message)
  }
}

function sized(src: string, params: Record<string, string>): string {
  const url = new URL(src)
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)
  return url.href
}

function withUtm(link: string): string {
  return `${link}${link.includes('?') ? '&' : '?'}${UTM}`
}

async function request(provider: Provider, key: string, url: string, signal?: AbortSignal): Promise<unknown> {
  const headers: Record<string, string> =
    provider === 'unsplash' ? { Authorization: `Client-ID ${key}`, 'Accept-Version': 'v1' } : { Authorization: key }
  let response: Response
  try {
    response = await fetch(url, { headers, signal })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new OnlineError(`Couldn’t reach ${PROVIDERS[provider].name}. Check your connection.`)
  }
  const name = PROVIDERS[provider].name
  if (response.status === 401) throw new OnlineError(`${name} didn’t accept this key.`, true)
  if (response.status === 403 || response.status === 429) throw new OnlineError(`${name}’s hourly limit was reached. Try again later.`)
  if (!response.ok) throw new OnlineError(`${name} answered with an error (${response.status}).`)
  return response.json()
}

interface UnsplashPhoto {
  id: string
  color: string | null
  alt_description: string | null
  urls: { raw: string }
  links: { html: string; download_location: string }
  user: { name: string; links: { html: string } }
}

interface PexelsPhoto {
  id: number
  url: string
  alt: string
  avg_color: string | null
  photographer: string
  photographer_url: string
  src: { original: string }
}

export async function searchPhotos(provider: Provider, key: string, query: string, page: number, signal?: AbortSignal): Promise<OnlinePage> {
  const params = new URLSearchParams({ query, page: String(page), per_page: String(PER_PAGE), orientation: 'landscape' })

  if (provider === 'unsplash') {
    params.set('content_filter', 'high')
    const data = (await request(provider, key, `https://api.unsplash.com/search/photos?${params}`, signal)) as {
      results: UnsplashPhoto[]
      total_pages: number
    }
    return {
      hasMore: page < data.total_pages,
      photos: data.results.map((photo) => ({
        id: photo.id,
        thumb: sized(photo.urls.raw, { w: String(THUMB_WIDTH), q: '70', fm: 'jpg', fit: 'max' }),
        full: sized(photo.urls.raw, { w: String(FULL_WIDTH), q: '85', fm: 'jpg', fit: 'max' }),
        color: photo.color ?? '#808080',
        alt: photo.alt_description ?? `Photo by ${photo.user.name}`,
        credit: { author: photo.user.name, authorUrl: withUtm(photo.user.links.html), source: 'Unsplash', url: withUtm(photo.links.html) },
        track: photo.links.download_location,
      })),
    }
  }

  const data = (await request(provider, key, `https://api.pexels.com/v1/search?${params}`, signal)) as {
    photos: PexelsPhoto[]
    next_page?: string
  }
  return {
    hasMore: !!data.next_page,
    photos: data.photos.map((photo) => ({
      id: String(photo.id),
      thumb: sized(photo.src.original, { auto: 'compress', cs: 'tinysrgb', w: String(THUMB_WIDTH) }),
      full: sized(photo.src.original, { auto: 'compress', cs: 'tinysrgb', w: String(FULL_WIDTH) }),
      color: photo.avg_color ?? '#808080',
      alt: photo.alt || `Photo by ${photo.photographer}`,
      credit: { author: photo.photographer, authorUrl: photo.photographer_url, source: 'Pexels', url: photo.url },
    })),
  }
}

export async function downloadPhoto(provider: Provider, key: string, photo: OnlinePhoto): Promise<File> {
  let response: Response
  try {
    response = await fetch(photo.full)
  } catch {
    throw new OnlineError('The photo couldn’t be downloaded. Check your connection.')
  }
  if (!response.ok) throw new OnlineError(`The photo couldn’t be downloaded (${response.status}).`)
  const blob = await response.blob()
  if (photo.track) void request(provider, key, photo.track).catch(() => {})
  const type = blob.type.startsWith('image/') ? blob.type : 'image/jpeg'
  const name = photo.alt.charAt(0).toUpperCase() + photo.alt.slice(1, 60)
  return new File([blob], `${name}.${type.split('/')[1]}`, { type })
}
