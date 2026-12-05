import { LazyMotion, MotionConfig } from 'motion/react'
import type { ReactNode } from 'react'
import { useSettings } from '../state/settings'

// Animation features load after first paint; nothing animates on initial render.
const loadFeatures = () => import('./motionFeatures').then((mod) => mod.default)

export function MotionProvider({ children }: { children: ReactNode }) {
  const motion = useSettings((s) => s.settings.general.motion)
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion={motion === 'system' ? 'user' : motion === 'reduced' ? 'always' : 'never'}>{children}</MotionConfig>
    </LazyMotion>
  )
}
