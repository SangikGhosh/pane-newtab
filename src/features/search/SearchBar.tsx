import { ArrowUpRight, Search } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { useLiquidGlass } from '../../lib/liquidGlass'
import { hasOpenLayer } from '../../lib/useEscape'
import { displayHost, looksLikeUrl, normalizeUrl } from '../../lib/url'
import { useBoardUI } from '../../state/board'
import { useSettings } from '../../state/settings'
import { isEditableTarget } from '../board/drag'
import { runSearch } from './search'

/** An inert board page cannot take focus, so the search bar's page is shown first. */
function focusSearch(input: HTMLInputElement) {
  const page = input.closest<HTMLElement>('[data-page]')
  if (page?.inert) flushSync(() => useBoardUI.getState().setPage(Number(page.dataset.page)))
  input.focus({ preventScroll: true })
}

export function SearchBar() {
  const options = useSettings((s) => s.settings.search)
  const inputRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  useLiquidGlass(formRef)
  const modifierRef = useRef(false)
  const [query, setQuery] = useState('')
  const address = options.openUrls && looksLikeUrl(query) ? normalizeUrl(query) : null

  // "/" or ⌘K / Ctrl+K focuses search; typing anywhere starts a search.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const input = inputRef.current
      if (!input || !options.visible || event.defaultPrevented || hasOpenLayer() || isEditableTarget(document.activeElement)) return
      if ((event.key === 'k' && (event.metaKey || event.ctrlKey)) || event.key === '/') {
        event.preventDefault()
        focusSearch(input)
      } else if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey && event.key !== ' ') {
        focusSearch(input)
      }
    }
    addEventListener('keydown', onKeyDown)
    return () => removeEventListener('keydown', onKeyDown)
  }, [options.visible])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const text = query.trim()
    if (!text) return
    runSearch(text, options, options.openIn === 'new' || modifierRef.current)
  }

  return (
    <form ref={formRef} role="search" onSubmit={submit} className="search material mat-regular glass-clear" onClick={() => inputRef.current?.focus()}>
      <Search size={Math.round(options.height * 0.38)} strokeWidth={2.1} className="shrink-0 text-[rgb(var(--ink)/0.5)]" aria-hidden />
      <input
        ref={inputRef}
        type="text"
        inputMode="search"
        enterKeyHint="search"
        aria-label="Search or enter address"
        placeholder="Search or enter address"
        autoComplete="off"
        spellCheck={false}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          modifierRef.current = e.metaKey || e.ctrlKey
          if (e.key === 'Escape') {
            e.preventDefault()
            if (query) setQuery('')
            else e.currentTarget.blur()
          }
        }}
      />
      {address && (
        <span className="text-secondary flex shrink-0 items-center gap-1 text-[12px]" aria-live="polite">
          Go to {displayHost(address)}
          <ArrowUpRight size={14} strokeWidth={2} aria-hidden />
        </span>
      )}
    </form>
  )
}
