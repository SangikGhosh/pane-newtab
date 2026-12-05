import { assetUrl } from '../../lib/assets'
import type { WallpaperMeta } from '../../state/wallpapers'

export function wallpaperSrc(meta: WallpaperMeta): Promise<string | null> {
  return meta.source === 'bundled' ? Promise.resolve(`wallpapers/${meta.id}.jpg`) : assetUrl('wallpapers', meta.id)
}

export function thumbSrc(meta: WallpaperMeta): Promise<string | null> {
  return meta.source === 'bundled' ? Promise.resolve(`wallpapers/thumbs/${meta.id}.webp`) : assetUrl('thumbs', meta.id)
}
