import { useSettings } from '../../state/settings'
import { toast } from '../../state/ui'
import { useWallpapers, type WallpaperCredit } from '../../state/wallpapers'

/** Stores the files, applies the last one, and offers to undo the switch. */
export async function addWallpapers(files: Iterable<File>, credit?: WallpaperCredit): Promise<void> {
  const images = Array.from(files).filter((f) => f.type.startsWith('image/'))
  if (!images.length) {
    toast('Drop an image file to use it as your wallpaper.', { tone: 'error' })
    return
  }
  const previousId = useSettings.getState().settings.wallpaper.activeId
  let lastId: string | null = null
  for (const file of images) {
    try {
      lastId = (await useWallpapers.getState().add(file, credit)).id
    } catch (error) {
      toast(error instanceof Error ? error.message : 'That image couldn’t be added.', { tone: 'error' })
    }
  }
  if (!lastId) return
  useSettings.getState().update('wallpaper', { activeId: lastId })
  toast(images.length > 1 ? `${images.length} wallpapers added` : 'Wallpaper added', {
    action: { label: 'Undo', run: () => useSettings.getState().update('wallpaper', { activeId: previousId }) },
  })
}
