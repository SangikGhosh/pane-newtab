import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react'
import { useEffect } from 'react'
import { toast } from '../../../state/ui'
import { useWidgets } from '../../../state/widgets'
import { useNow } from '../../clock/time'
import type { WidgetConfigs } from '../defs'
import type { WidgetProps } from '../registry'
import { finished, pause, remaining, reset, skip, start } from './focus'

type Focus = WidgetConfigs['focus']

const SAMPLE: Focus = { focusMin: 25, breakMin: 5, phase: 'focus', endsAt: null, remainingMs: 18 * 60000 + 42000 }
/** A timer that ended longer ago than this (the browser was closed) moves to its next phase, paused, without a chime. */
const STALE_MS = 60_000
const ACTIVATION_WAIT_MS = 1500
const MAX_TIMEOUT = 2 ** 31 - 1

const clock = (ms: number) => {
  const total = Math.ceil(ms / 1000)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

function chime() {
  const ctx = new AudioContext()
  void ctx.resume()
  ;[659.25, 880].forEach((frequency, i) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const t = ctx.currentTime + i * 0.2
    osc.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.2, t + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + 1)
  })
  setTimeout(() => void ctx.close(), 1600)
}

let savedTitle: string | null = null
const restoreTitle = () => {
  if (savedTitle !== null) document.title = savedTitle
  savedTitle = null
}

/** Marks the tab until the user comes back to it. */
function flagTitle(text: string) {
  if (document.hasFocus()) return
  if (savedTitle === null) {
    savedTitle = document.title
    addEventListener('focus', restoreTitle, { once: true })
  }
  document.title = text
}

const save = (id: string, config: Focus) => useWidgets.getState().update(id, { config })

/**
 * Every open Pane tab notices the end and moves to the next phase at once. The first to take the
 * lock plays the chime, shows the toast and flags the title, recording the end time it handled so
 * the others skip those.
 */
function complete(id: string, config: Focus) {
  if (config.endsAt === null) return
  const endsAt = config.endsAt
  // Idempotent on endsAt, so every tab applies it whatever another tab has or has not written yet.
  const current = useWidgets.getState().widgets.find((w) => w.id === id)
  if (current?.type === 'focus' && current.config.endsAt === endsAt) save(id, skip(current.config))
  // A tab the user has interacted with can play the chime, so one that has not waits to let such a tab take the lock first.
  const wait = navigator.userActivation?.hasBeenActive === false ? ACTIVATION_WAIT_MS : 0
  setTimeout(() => {
    void navigator.locks.request(`pane-focus-${id}`, () => {
      const marker = `pane:focus-handled:${id}`
      if (localStorage.getItem(marker) === String(endsAt)) return
      localStorage.setItem(marker, String(endsAt))
      if (Date.now() - endsAt > STALE_MS) return
      const focusDone = config.phase === 'focus'
      chime()
      toast(focusDone ? 'Focus complete — time for a break' : 'Break over — time to focus')
      flagTitle(focusDone ? 'Focus complete' : 'Break over')
    })
  }, wait)
}

export function FocusWidget({ widget, size, preview }: WidgetProps<'focus'>) {
  const config = preview ? SAMPLE : widget.config
  const running = config.endsAt !== null
  useNow(running)
  const left = remaining(config, Date.now())
  const full = (config.phase === 'focus' ? config.focusMin : config.breakMin) * 60000
  const label = config.phase === 'focus' ? 'Focus' : 'Break'

  useEffect(() => {
    if (preview || config.endsAt === null) return
    let timer = 0
    const check = () => {
      if (finished(config, Date.now())) complete(widget.id, config)
      else timer = window.setTimeout(check, Math.min(MAX_TIMEOUT, (config.endsAt ?? 0) - Date.now()))
    }
    check()
    return () => clearTimeout(timer)
  }, [preview, config, widget.id])

  const apply = (next: Focus) => save(widget.id, next)

  return (
    <div className="focus" data-size={size} data-phase={config.phase} data-running={running || undefined}>
      <div className="focus-ring">
        <svg viewBox="0 0 100 100" aria-hidden>
          <circle className="focus-track" cx="50" cy="50" r="44" pathLength="1" />
          <circle className="focus-fill" cx="50" cy="50" r="44" pathLength="1" style={{ strokeDashoffset: 1 - Math.min(1, Math.max(0, left / full)) }} />
        </svg>
        <div className="focus-center">
          <div className="focus-phase" aria-hidden>
            {label}
          </div>
          <div className="focus-time" role="timer" aria-label={`${label}, ${clock(left)} left`}>
            {clock(left)}
          </div>
        </div>
      </div>
      <div className="focus-side">
        <div className="focus-controls" role="group" aria-label="Focus timer controls" inert={preview}>
          <button type="button" className="focus-btn" data-no-drag aria-label="Reset" onClick={() => apply(reset(config))}>
            <RotateCcw aria-hidden />
          </button>
          <button
            type="button"
            className="focus-btn focus-main"
            data-no-drag
            aria-label={running ? 'Pause' : 'Start'}
            onClick={() => apply(running ? pause(config, Date.now()) : start(config, Date.now()))}
          >
            {running ? <Pause fill="currentColor" aria-hidden /> : <Play fill="currentColor" aria-hidden />}
          </button>
          <button type="button" className="focus-btn" data-no-drag aria-label={`Skip to ${config.phase === 'focus' ? 'break' : 'focus'}`} onClick={() => apply(skip(config))}>
            <SkipForward aria-hidden />
          </button>
        </div>
      </div>
    </div>
  )
}
