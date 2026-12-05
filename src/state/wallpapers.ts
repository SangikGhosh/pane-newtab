import { create } from 'zustand'
import bundled from '../features/wallpaper/bundled.json'
import { uid } from '../lib/env'
import { assetDelete, assetPut } from '../lib/idb'
import { prepareWallpaper, type ImageAnalysis, type RGB } from '../lib/image'

/** Attribution for a photo found online (shown in Settings, as the photo services ask). */
export interface WallpaperCredit {
  author: string
  authorUrl: string
  source: string
  url: string
}

export interface WallpaperMeta extends ImageAnalysis {
  id: string
  name: string
  source: 'bundled' | 'user'
  width?: number
  height?: number
  credit?: WallpaperCredit
}

export const BUNDLED_WALLPAPERS: WallpaperMeta[] = bundled.map((w) => ({ ...w, tint: w.tint as RGB, source: 'bundled' }))

interface WallpapersState {
  user: WallpaperMeta[]
  add: (file: File, credit?: WallpaperCredit) => Promise<WallpaperMeta>
  remove: (id: string) => Promise<void>
}

export const useWallpapers = create<WallpapersState>()((set) => ({
  user: [],
  add: async (file, credit) => {
    const prepared = await prepareWallpaper(file)
    const id = uid()
    // The untouched original is stored; every adjustment is applied at render time.
    await assetPut('wallpapers', id, file)
    await assetPut('thumbs', id, prepared.thumb)
    const meta: WallpaperMeta = {
      id,
      name: file.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Wallpaper',
      source: 'user',
      width: prepared.width,
      height: prepared.height,
      ...prepared.analysis,
      ...(credit && { credit }),
    }
    set((state) => ({ user: [...state.user, meta] }))
    return meta
  },
  remove: async (id) => {
    set((state) => ({ user: state.user.filter((w) => w.id !== id) }))
    await Promise.all([assetDelete('wallpapers', id), assetDelete('thumbs', id)])
  },
}))

export function findWallpaper(id: string, user = useWallpapers.getState().user): WallpaperMeta | undefined {
  return BUNDLED_WALLPAPERS.find((w) => w.id === id) ?? user.find((w) => w.id === id)
}

export function sanitizeWallpapers(input: unknown): WallpaperMeta[] {
  if (!Array.isArray(input)) return []
  return input.filter(
    (w): w is WallpaperMeta =>
      !!w &&
      typeof w === 'object' &&
      typeof w.id === 'string' &&
      typeof w.name === 'string' &&
      typeof w.lightness === 'number' &&
      typeof w.centerLightness === 'number' &&
      Array.isArray(w.tint) &&
      typeof w.placeholder === 'string' &&
      w.placeholder.startsWith('data:image/'),
  ).map(({ credit, ...w }) => ({ ...w, source: 'user' as const, ...(isCredit(credit) && { credit }) }))
}

function isCredit(value: unknown): value is WallpaperCredit {
  if (!value || typeof value !== 'object') return false
  const credit = value as Record<string, unknown>
  return (
    ['author', 'authorUrl', 'source', 'url'].every((key) => typeof credit[key] === 'string') &&
    [credit.authorUrl, credit.url].every((url) => /^https:\/\//.test(url as string))
  )
}
