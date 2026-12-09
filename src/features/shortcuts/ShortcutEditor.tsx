import { AnimatePresence } from 'motion/react'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { assetPut } from '../../lib/idb'
import { uid } from '../../lib/env'
import { prepareIcon } from '../../lib/image'
import { nameFromUrl, normalizeUrl } from '../../lib/url'
import { placeOnBoard } from '../../state/board'
import { useShortcuts, type ShortcutIcon } from '../../state/shortcuts'
import { toast, useUI } from '../../state/ui'
import { Dialog } from '../../ui/Dialog'
import { removeShortcut } from './actions'
import { iconCandidates, resolveIcon, sameIcon } from './favicon'
import { ShortcutIconView } from './ShortcutIconView'

export default function ShortcutEditor() {
  const editor = useUI((s) => s.editor)
  return <AnimatePresence>{editor && <EditorDialog key={editor.mode === 'edit' ? editor.id : 'add'} />}</AnimatePresence>
}

const originOf = (url: string | null) => (url ? new URL(url).origin : null)

const CHOICE_LABELS: Record<ShortcutIcon['kind'], string> = {
  touch: 'Full icon',
  favicon: 'Logo',
  chrome: 'Browser’s icon',
  custom: 'Your image',
  monogram: 'Letter',
}

function EditorDialog() {
  const editor = useUI((s) => s.editor)
  const close = useUI((s) => s.closeEditor)
  const existing = useShortcuts((s) => (editor?.mode === 'edit' ? s.shortcuts.find((x) => x.id === editor.id) : undefined))
  const titleId = useId()
  const fileRef = useRef<HTMLInputElement>(null)
  const urlRef = useRef<HTMLInputElement>(null)

  const [url, setUrl] = useState(existing?.url ?? '')
  const [title, setTitle] = useState(existing?.title ?? '')
  const [icon, setIcon] = useState<ShortcutIcon | undefined>(existing?.icon)
  const [iconOrigin, setIconOrigin] = useState(originOf(existing?.url ?? null))
  const [error, setError] = useState<string | null>(null)
  const [choices, setChoices] = useState<{ origin: string; icons: ShortcutIcon[] } | null>(null)
  // An uploaded image stays on offer after another icon is chosen.
  const [uploaded, setUploaded] = useState(existing?.icon?.kind === 'custom' ? existing.icon : undefined)

  const normalized = normalizeUrl(url)
  const origin = originOf(normalized)
  const suggestedTitle = normalized ? nameFromUrl(normalized) : ''
  const duplicate = !existing && normalized && useShortcuts.getState().shortcuts.some((s) => s.url === normalized)

  // Look up the icon once the address settles on a new site. Custom icons are kept.
  useEffect(() => {
    if (!origin || origin === iconOrigin || icon?.kind === 'custom') return
    let cancelled = false
    const timer = window.setTimeout(() => {
      void resolveIcon(normalized!).then((resolved) => {
        if (cancelled) return
        setIcon(resolved)
        setIconOrigin(origin)
      })
    }, 350)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [origin, iconOrigin, icon?.kind, normalized])

  // Every icon the site offers, for the user to choose from.
  useEffect(() => {
    if (!origin) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      void iconCandidates(normalized!).then((icons) => !cancelled && setChoices({ origin, icons }))
    }, 350)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
    // Only a new site needs a new list, not each keystroke in its path.
  }, [origin])

  const shownIcon = origin === iconOrigin || icon?.kind === 'custom' ? icon : undefined
  const offered = choices?.origin === origin ? choices.icons : null
  // In a fixed order, so choosing one doesn't move it; the saved icon leads when the site no longer offers it.
  const saved = existing && originOf(existing.url) === origin ? existing.icon : undefined
  const listed = offered && [saved, uploaded, ...offered].filter((c, i, all): c is ShortcutIcon => !!c && all.findIndex((o) => sameIcon(o, c)) === i)
  const options = listed && shownIcon && !listed.some((c) => sameIcon(c, shownIcon)) ? [shownIcon, ...listed] : listed

  const uploadIcon = async (file: File | undefined) => {
    if (!file) return
    try {
      const assetId = uid()
      await assetPut('icons', assetId, await prepareIcon(file))
      setIcon({ kind: 'custom', assetId })
      setUploaded({ kind: 'custom', assetId })
      setIconOrigin(origin)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'That image couldn’t be used.', { tone: 'error' })
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!normalized) {
      setError('Enter a web address, like example.com')
      urlRef.current?.focus()
      return
    }
    const sameSite = origin === iconOrigin || icon?.kind === 'custom'
    const values = { url: normalized, title: title.trim() || suggestedTitle, icon: sameSite ? icon : undefined }
    if (existing) useShortcuts.getState().update(existing.id, values)
    else placeOnBoard(useShortcuts.getState().add(values).id, { w: 1, h: 1 }, editor?.mode === 'add' ? editor.at : undefined)
    close()
  }

  if (editor?.mode === 'edit' && !existing) return null

  return (
    <Dialog onClose={close} labelledBy={titleId} className="w-[360px] max-w-full">
      <form onSubmit={submit} noValidate className="flex flex-col gap-5 p-6">
        <div className="flex flex-col items-center gap-3">
          <div style={{ '--icon-size': '68px', '--plate-opacity': '0.9' } as React.CSSProperties}>
            {normalized ? (
              <ShortcutIconView shortcut={{ url: normalized, title: title || suggestedTitle, icon: shownIcon }} persist={false} />
            ) : (
              <span className="tile-icon squircle plate-adaptive" />
            )}
          </div>
          <h2 id={titleId} className="text-[15px] font-semibold tracking-[-0.01em]">
            {existing ? 'Edit Shortcut' : 'Add Shortcut'}
          </h2>
          {normalized && (
            <div className="icon-choices" role="group" aria-label="Icons found for this site" aria-busy={!options}>
              {options
                ? options.map((choice, i) => (
                    <button
                      key={i}
                      type="button"
                      className="icon-choice"
                      title={CHOICE_LABELS[choice.kind]}
                      aria-label={CHOICE_LABELS[choice.kind]}
                      aria-pressed={sameIcon(choice, shownIcon)}
                      onClick={() => {
                        setIcon(choice.kind === 'custom' ? choice : { ...choice, picked: true })
                        setIconOrigin(origin)
                      }}
                    >
                      <ShortcutIconView shortcut={{ url: normalized, title: title || suggestedTitle, icon: choice }} persist={false} />
                    </button>
                  ))
                : Array.from({ length: 4 }, (_, i) => <span key={i} className="icon-choice-placeholder squircle" />)}
            </div>
          )}
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
            Choose Icon…
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void uploadIcon(e.target.files?.[0])} />
        </div>

        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-secondary text-[12px] font-medium">Address</span>
            <input
              ref={urlRef}
              data-autofocus
              className="field"
              type="url"
              inputMode="url"
              placeholder="example.com"
              autoComplete="off"
              spellCheck={false}
              value={url}
              aria-invalid={!!error}
              aria-describedby={`${titleId}-hint`}
              onChange={(e) => {
                setUrl(e.target.value)
                setError(null)
              }}
            />
            <span id={`${titleId}-hint`} className={`min-h-4 text-[11.5px] ${error ? 'text-[rgb(var(--danger))]' : 'text-tertiary'}`}>
              {error ?? (duplicate ? 'This site is already in your shortcuts.' : '')}
            </span>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-secondary text-[12px] font-medium">Name</span>
            <input
              className="field"
              type="text"
              maxLength={80}
              placeholder={suggestedTitle || 'Name'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
        </div>

        <div className="flex items-center gap-2">
          {existing && (
            <button
              type="button"
              className="btn btn-quiet btn-danger -ml-2"
              onClick={() => {
                close()
                removeShortcut(existing.id)
              }}
            >
              Remove
            </button>
          )}
          <span className="flex-1" />
          <button type="button" className="btn" onClick={close}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary min-w-16" disabled={!url.trim()}>
            {existing ? 'Save' : 'Add'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
