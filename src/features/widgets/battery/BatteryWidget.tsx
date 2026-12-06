import { Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { WidgetProps } from '../registry'

interface BatteryManager extends EventTarget {
  level: number
  charging: boolean
}

const SAMPLE = { level: 0.76, charging: true }

/** `null` while the reading is pending or the browser has no Battery API. */
function useBattery(preview: boolean) {
  const [reading, setReading] = useState<{ level: number; charging: boolean } | null>(preview ? SAMPLE : null)
  useEffect(() => {
    if (preview) return
    let live = true
    let battery: BatteryManager | undefined
    const read = () => battery && setReading({ level: battery.level, charging: battery.charging })
    const { getBattery } = navigator as Navigator & { getBattery?: () => Promise<BatteryManager> }
    void getBattery?.call(navigator).then((b) => {
      if (!live) return
      battery = b
      read()
      b.addEventListener('levelchange', read)
      b.addEventListener('chargingchange', read)
    })
    return () => {
      live = false
      battery?.removeEventListener('levelchange', read)
      battery?.removeEventListener('chargingchange', read)
    }
  }, [preview])
  return reading
}

export function BatteryWidget({ size, preview }: WidgetProps<'battery'>) {
  const reading = useBattery(Boolean(preview))
  const percent = reading ? Math.round(reading.level * 100) : null
  const tone = reading?.charging ? 'charging' : percent !== null && percent <= 20 ? 'low' : 'normal'

  return (
    <div
      className="bat"
      data-size={size}
      data-tone={tone}
      role="img"
      aria-label={reading ? `Battery ${percent}%${reading.charging ? ', charging' : ''}` : 'Battery unavailable'}
    >
      <div className="bat-heading" aria-hidden>
        Battery
      </div>
      <div className="bat-ring" aria-hidden>
        <svg viewBox="0 0 100 100">
          <circle className="bat-track" cx="50" cy="50" r="42" pathLength="1" />
          <circle className="bat-fill" cx="50" cy="50" r="42" pathLength="1" style={{ strokeDashoffset: 1 - (reading?.level ?? 0) }} />
        </svg>
        <span className="bat-value">{percent === null ? '–' : `${percent}%`}</span>
      </div>
      <div className="bat-state" aria-hidden>
        {reading?.charging && <Zap fill="currentColor" strokeWidth={0} />}
        {reading?.charging ? 'Charging' : ' '}
      </div>
    </div>
  )
}
