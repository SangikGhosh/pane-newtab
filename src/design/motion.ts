import type { Transition } from 'motion/react'

/*
 * Motion specification. Springs are expressed as bounce + perceived duration, which map to
 * damping ratio + response. Default is critically damped (no overshoot); bounce is reserved
 * for momentum-driven moments such as a drop.
 */
export const spring = {
  /** General UI: panels, dialogs, layout shifts. */
  default: { type: 'spring', bounce: 0, duration: 0.38 },
  /** Small, fast surfaces: menus, toasts, selection indicators. */
  snappy: { type: 'spring', bounce: 0, duration: 0.26 },
  /** Larger surfaces arriving from an anchor. */
  panel: { type: 'spring', bounce: 0, duration: 0.44 },
  /** Settling after a drag. */
  drop: { type: 'spring', bounce: 0.18, duration: 0.42 },
} satisfies Record<string, Transition>

export const fade = { duration: 0.18, ease: [0.22, 1, 0.36, 1] } satisfies Transition
export const wallpaperFade = { duration: 0.7, ease: [0.4, 0, 0.2, 1] } satisfies Transition
