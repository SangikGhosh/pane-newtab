/* Image decoding, thumbnailing and luminance analysis. Metrics mirror scripts/generate-assets.py. */

export type RGB = [number, number, number]

export interface ImageAnalysis {
  /** CIE L* / 100 of the whole image. */
  lightness: number
  /** CIE L* / 100 of the centre region, where the search bar and grid sit. */
  centerLightness: number
  tint: RGB
  /** ~1 KB JPEG data URL painted before the full image decodes. */
  placeholder: string
}

export const MAX_WALLPAPER_BYTES = 60 * 1024 * 1024
export const MAX_ICON_BYTES = 8 * 1024 * 1024

const toLinear = (c: number) => {
  const v = c / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}
const toSrgb = (v: number) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))

export const lightnessFromY = (y: number) => (y > 0.008856 ? (116 * Math.cbrt(y) - 16) / 100 : (903.3 * y) / 100)
export const yFromLightness = (l: number) => {
  const f = (l * 100 + 16) / 116
  return f ** 3 > 0.008856 ? f ** 3 : (l * 100) / 903.3
}

function analyze(source: CanvasImageSource): ImageAnalysis {
  const canvas = document.createElement('canvas')
  canvas.width = 48
  canvas.height = 30
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, 48, 30)
  const { data } = ctx.getImageData(0, 0, 48, 30)

  let sumY = 0
  let centerY = 0
  let centerCount = 0
  const sum = [0, 0, 0]
  for (let i = 0; i < data.length; i += 4) {
    const r = toLinear(data[i]!)
    const g = toLinear(data[i + 1]!)
    const b = toLinear(data[i + 2]!)
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    const px = (i / 4) % 48
    const py = Math.floor(i / 4 / 48)
    sumY += y
    sum[0]! += r
    sum[1]! += g
    sum[2]! += b
    if (px >= 10 && px < 38 && py >= 6 && py < 24) {
      centerY += y
      centerCount++
    }
  }
  const count = data.length / 4

  const placeholder = document.createElement('canvas')
  placeholder.width = 32
  placeholder.height = 20
  placeholder.getContext('2d')!.drawImage(source, 0, 0, 32, 20)

  return {
    lightness: Number(lightnessFromY(sumY / count).toFixed(3)),
    centerLightness: Number(lightnessFromY(centerY / centerCount).toFixed(3)),
    tint: sum.map((v) => toSrgb(v / count)) as RGB,
    placeholder: placeholder.toDataURL('image/jpeg', 0.7),
  }
}

async function toBlob(source: CanvasImageSource, width: number, height: number, type: string, quality?: number) {
  const canvas = new OffscreenCanvas(width, height)
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, width, height)
  return canvas.convertToBlob({ type, quality })
}

async function decode(file: Blob, options?: ImageBitmapOptions): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, options)
  } catch {
    throw new Error('This image format can’t be opened. Try a JPEG, PNG, WebP or AVIF file.')
  }
}

export interface PreparedWallpaper {
  width: number
  height: number
  thumb: Blob
  analysis: ImageAnalysis
}

export async function prepareWallpaper(file: Blob): Promise<PreparedWallpaper> {
  if (!file.type.startsWith('image/')) throw new Error('That file isn’t an image.')
  if (file.size > MAX_WALLPAPER_BYTES) throw new Error('That image is larger than 60 MB.')
  const full = await decode(file)
  const { width, height } = full
  full.close()

  const thumbWidth = Math.min(640, width)
  const thumbHeight = Math.max(1, Math.round((thumbWidth * height) / width))
  const small = await decode(file, { resizeWidth: thumbWidth, resizeHeight: thumbHeight, resizeQuality: 'high' })
  try {
    const thumb = await toBlob(small, thumbWidth, thumbHeight, 'image/webp', 0.82)
    return { width, height, thumb, analysis: analyze(small) }
  } finally {
    small.close()
  }
}

/** Centre-crops to a 256px square, keeping transparency. */
export async function prepareIcon(file: Blob): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('That file isn’t an image.')
  if (file.size > MAX_ICON_BYTES) throw new Error('That image is larger than 8 MB.')
  const bitmap = await decode(file)
  try {
    const side = Math.min(bitmap.width, bitmap.height)
    const canvas = new OffscreenCanvas(256, 256)
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 256, 256)
    return await canvas.convertToBlob({ type: 'image/webp', quality: 0.9 })
  } finally {
    bitmap.close()
  }
}

/** Loads an image URL and resolves with its natural size, or null on failure/timeout. */
export function probeImage(src: string, timeout = 3000): Promise<{ width: number; height: number; image: HTMLImageElement } | null> {
  return new Promise((resolve) => {
    const image = new Image()
    const timer = window.setTimeout(() => finish(null), timeout)
    function finish(result: { width: number; height: number; image: HTMLImageElement } | null) {
      window.clearTimeout(timer)
      image.onload = image.onerror = null
      resolve(result)
    }
    image.onload = () => finish(image.naturalWidth > 0 ? { width: image.naturalWidth, height: image.naturalHeight, image } : null)
    image.onerror = () => finish(null)
    image.decoding = 'async'
    image.src = src
  })
}
