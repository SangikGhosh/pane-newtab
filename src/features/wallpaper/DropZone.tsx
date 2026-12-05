import { AnimatePresence, m } from 'motion/react'
import { ImagePlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { fade, spring } from '../../design/motion'
import { useUI } from '../../state/ui'
import { addWallpapers } from './addWallpaper'

const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files')

/** Drop an image anywhere on the page to make it the wallpaper. */
export function WallpaperDropZone() {
  const [active, setActive] = useState(false)

  useEffect(() => {
    let depth = 0
    const enter = (e: DragEvent) => {
      if (!hasFiles(e) || useUI.getState().editor) return
      depth++
      setActive(true)
    }
    const leave = () => {
      depth = Math.max(0, depth - 1)
      if (!depth) setActive(false)
    }
    const over = (e: DragEvent) => {
      if (!hasFiles(e) || useUI.getState().editor) return
      e.preventDefault()
      e.dataTransfer!.dropEffect = 'copy'
    }
    const drop = (e: DragEvent) => {
      depth = 0
      setActive(false)
      if (!hasFiles(e) || useUI.getState().editor) return
      e.preventDefault()
      void addWallpapers(e.dataTransfer!.files)
    }
    addEventListener('dragenter', enter)
    addEventListener('dragleave', leave)
    addEventListener('dragover', over)
    addEventListener('drop', drop)
    return () => {
      removeEventListener('dragenter', enter)
      removeEventListener('dragleave', leave)
      removeEventListener('dragover', over)
      removeEventListener('drop', drop)
    }
  }, [])

  return (
    <AnimatePresence>
      {active && (
        <m.div
          className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-black/20"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={fade}
        >
          <m.div
            className="material mat-thick squircle shape-dialog flex flex-col items-center gap-3 px-10 py-8"
            initial={{ scale: 0.94 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0.97 }}
            transition={spring.panel}
          >
            <ImagePlus size={30} strokeWidth={1.6} className="opacity-80" />
            <p className="text-[15px] font-medium tracking-[-0.01em]">Drop to set as wallpaper</p>
            <p className="text-secondary text-[12px]">Stays on this device</p>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
