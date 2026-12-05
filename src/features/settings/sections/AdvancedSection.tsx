import { Download, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { eraseEverything } from '../../../state/persistence'
import { DEFAULT_SETTINGS, useSettings } from '../../../state/settings'
import { useShortcuts } from '../../../state/shortcuts'
import { toast } from '../../../state/ui'
import { useWallpapers } from '../../../state/wallpapers'
import { Group, ToggleRow } from '../../../ui/controls'
import { exportBackup, importBackup } from '../../config/backup'

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/** Destructive actions ask for a second click instead of a modal alert. */
function ConfirmButton({ label, onConfirm, danger }: { label: string; onConfirm: () => void; danger?: boolean }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const timer = window.setTimeout(() => setArmed(false), 3500)
    return () => window.clearTimeout(timer)
  }, [armed])
  return (
    <button
      type="button"
      className={`btn ${danger || armed ? 'btn-danger' : ''}`}
      onClick={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}
    >
      {armed ? 'Click Again to Confirm' : label}
    </button>
  )
}

export function AdvancedSection() {
  const [includeImages, setIncludeImages] = useState(true)
  const [busy, setBusy] = useState(false)
  const [usage, setUsage] = useState<string | null>(null)
  const shortcutCount = useShortcuts((s) => s.shortcuts.length)
  const wallpaperCount = useWallpapers((s) => s.user.length)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void navigator.storage?.estimate().then((e) => setUsage(formatBytes(e.usage ?? 0)))
  }, [wallpaperCount])

  const run = async (task: () => Promise<string | void>, failure: string) => {
    setBusy(true)
    try {
      const message = await task()
      if (message) toast(message)
    } catch (error) {
      toast(error instanceof Error ? error.message : failure, { tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Group title="Backup" footer="A single file with your settings, shortcuts and, optionally, your own wallpapers and icons.">
        <ToggleRow label="Include images" checked={includeImages} onChange={setIncludeImages} />
        <div className="flex gap-2 px-3 py-2.5">
          <button type="button" className="btn" disabled={busy} onClick={() => void run(() => exportBackup(includeImages), 'Export failed.')}>
            <Download size={14} strokeWidth={2} aria-hidden />
            Export…
          </button>
          <button type="button" className="btn" disabled={busy} onClick={() => fileRef.current?.click()}>
            <Upload size={14} strokeWidth={2} aria-hidden />
            Import…
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void run(() => importBackup(file), 'Import failed.')
            }}
          />
        </div>
      </Group>

      <Group title="Storage">
        {[
          ['Shortcuts', String(shortcutCount)],
          ['Your wallpapers', String(wallpaperCount)],
          ['Space used', usage ?? '—'],
        ].map(([label, value]) => (
          <div key={label} className="flex min-h-10 items-center justify-between px-3">
            <span>{label}</span>
            <span className="text-secondary tabular-nums">{value}</span>
          </div>
        ))}
      </Group>

      <Group title="Reset" footer="Pane runs entirely on this device. The only requests it makes are to load site icons.">
        <div className="flex flex-wrap gap-2 px-3 py-2.5">
          <ConfirmButton
            label="Reset Settings"
            onConfirm={() => {
              useSettings.getState().replace(DEFAULT_SETTINGS)
              toast('Settings reset. Shortcuts and wallpapers were kept.')
            }}
          />
          <ConfirmButton label="Erase Everything" danger onConfirm={() => void eraseEverything()} />
        </div>
      </Group>
    </>
  )
}
