import { KeyRound, LoaderCircle, Search, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { toast } from '../../state/ui'
import { Dialog } from '../../ui/Dialog'
import { Segmented } from '../../ui/controls'
import { addWallpapers } from './addWallpaper'
import {
  downloadPhoto,
  loadOnlineState,
  OnlineError,
  PROVIDERS,
  saveOnlineState,
  searchPhotos,
  type OnlinePhoto,
  type OnlineState,
  type Provider,
} from './online'

const TOPICS = ['Nature', 'Mountains', 'Ocean', 'Space', 'Minimal', 'Abstract', 'City', 'Forest', 'Desert', 'Aurora']
const FIRST_QUERY = 'wallpaper'

/** Search Unsplash or Pexels; choosing a photo downloads it, stores it and applies it. */
export function WallpaperBrowser({ onClose }: { onClose: () => void }) {
  const titleId = useId()
  const [state, setState] = useState<OnlineState | null>(null)

  useEffect(() => {
    void loadOnlineState().then(setState)
  }, [])

  const update = (next: OnlineState) => {
    setState(next)
    void saveOnlineState(next)
  }

  const provider = state?.provider ?? 'unsplash'
  const key = state?.keys[provider]

  return (
    <Dialog onClose={onClose} labelledBy={titleId} className="flex h-[min(680px,calc(100dvh-48px))] w-[min(920px,calc(100vw-48px))] flex-col overflow-hidden">
      <header className="flex shrink-0 items-center gap-4 py-3 pr-3 pl-5">
        <h2 id={titleId} className="text-[15px] font-semibold tracking-[-0.012em]">
          Browse Wallpapers
        </h2>
        {state && (
          <Segmented
            label="Photo source"
            value={provider}
            onChange={(next) => update({ ...state, provider: next })}
            options={[
              { value: 'unsplash', label: 'Unsplash' },
              { value: 'pexels', label: 'Pexels' },
            ]}
          />
        )}
        <button type="button" className="btn btn-quiet btn-icon text-secondary ml-auto" aria-label="Close" onClick={onClose}>
          <X size={16} strokeWidth={2} />
        </button>
      </header>
      {state &&
        (key ? (
          <Results
            key={provider}
            provider={provider}
            apiKey={key}
            onApplied={onClose}
            onForgetKey={() => update({ ...state, keys: { ...state.keys, [provider]: undefined } })}
          />
        ) : (
          <KeySetup key={provider} provider={provider} onSave={(value) => update({ ...state, keys: { ...state.keys, [provider]: value } })} />
        ))}
    </Dialog>
  )
}

function KeySetup({ provider, onSave }: { provider: Provider; onSave: (key: string) => void }) {
  const { name, keyUrl, keyName } = PROVIDERS[provider]
  const [value, setValue] = useState('')
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const key = value.trim()
    if (!key || checking) return
    setChecking(true)
    setError(null)
    try {
      await searchPhotos(provider, key, FIRST_QUERY, 1)
      onSave(key)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The key couldn’t be checked.')
      setChecking(false)
    }
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 pb-10 text-center">
      <span className="grid size-11 place-items-center rounded-full bg-[rgb(var(--ink)/0.08)]">
        <KeyRound size={20} strokeWidth={1.8} aria-hidden />
      </span>
      <h3 className="text-[15px] font-semibold">Connect {name}</h3>
      <p className="text-secondary max-w-[400px] leading-relaxed">
        {name} needs a free {keyName}.{' '}
        <a href={keyUrl} target="_blank" rel="noreferrer" className="text-[rgb(var(--accent))] hover:underline">
          Create one on {name}
        </a>
        , then paste it here. It stays on this device.
      </p>
      <form onSubmit={submit} className="mt-1 flex w-full max-w-[400px] gap-2">
        <input
          autoFocus
          className="field"
          placeholder={keyName}
          spellCheck={false}
          autoComplete="off"
          value={value}
          aria-invalid={!!error}
          aria-label={`${name} ${keyName}`}
          onChange={(e) => setValue(e.target.value)}
        />
        <button type="submit" className="btn btn-primary h-8 shrink-0" disabled={!value.trim() || checking}>
          {checking ? 'Checking…' : 'Connect'}
        </button>
      </form>
      <p className="min-h-[1.4em] text-[11.5px] text-[rgb(var(--danger))]" role="alert">
        {error}
      </p>
    </div>
  )
}

type Status = { kind: 'loading' } | { kind: 'ready' } | { kind: 'error'; message: string; badKey: boolean }

function Results({ provider, apiKey, onApplied, onForgetKey }: { provider: Provider; apiKey: string; onApplied: () => void; onForgetKey: () => void }) {
  const { name } = PROVIDERS[provider]
  const [input, setInput] = useState('')
  // A new object for every request, so retrying the same query runs it again.
  const [request, setRequest] = useState({ query: FIRST_QUERY, page: 1 })
  const [photos, setPhotos] = useState<OnlinePhoto[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [status, setStatus] = useState<Status>({ kind: 'loading' })
  const [applying, setApplying] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    setStatus({ kind: 'loading' })
    const { query, page } = request
    searchPhotos(provider, apiKey, query, page, controller.signal).then(
      (result) => {
        setPhotos((current) => (page === 1 ? result.photos : [...current, ...result.photos.filter((p) => !current.some((c) => c.id === p.id))]))
        setHasMore(result.hasMore)
        setStatus({ kind: 'ready' })
      },
      (error: unknown) => {
        if (controller.signal.aborted) return
        setStatus({ kind: 'error', message: error instanceof Error ? error.message : 'Search failed.', badKey: error instanceof OnlineError && error.badKey })
      },
    )
    return () => controller.abort()
  }, [provider, apiKey, request])

  const search = (next: string) => {
    scrollRef.current?.scrollTo({ top: 0 })
    setPhotos([])
    setRequest({ query: next.trim() || FIRST_QUERY, page: 1 })
  }

  const apply = async (photo: OnlinePhoto) => {
    if (applying) return
    setApplying(photo.id)
    try {
      const file = await downloadPhoto(provider, apiKey, photo)
      await addWallpapers([file], photo.credit)
      onApplied()
    } catch (error) {
      toast(error instanceof Error ? error.message : 'The photo couldn’t be added.', { tone: 'error' })
      setApplying(null)
    }
  }

  return (
    <>
      <div className="flex shrink-0 flex-col gap-2.5 px-5 pb-3">
        <form
          role="search"
          className="relative"
          onSubmit={(event) => {
            event.preventDefault()
            search(input)
          }}
        >
          <Search size={15} strokeWidth={2} className="text-secondary pointer-events-none absolute top-1/2 left-3 -translate-y-1/2" aria-hidden />
          <input
            autoFocus
            type="search"
            className="field h-9 pl-9"
            placeholder={`Search ${name}`}
            spellCheck={false}
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        </form>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Topics">
          {TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              aria-pressed={request.query === topic}
              className="topic-chip"
              onClick={() => {
                setInput(topic)
                search(topic)
              }}
            >
              {topic}
            </button>
          ))}
        </div>
      </div>

      <div ref={scrollRef} className="panel-scroll flex-1 px-5 pt-1 pr-[10px] pb-5" aria-busy={status.kind === 'loading'}>
        {status.kind === 'error' && !photos.length ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <p className="text-secondary max-w-[360px]">{status.message}</p>
            {status.badKey ? (
              <button type="button" className="btn" onClick={onForgetKey}>
                Enter a New Key
              </button>
            ) : (
              <button type="button" className="btn" onClick={() => setRequest({ ...request })}>
                Try Again
              </button>
            )}
          </div>
        ) : (
          <>
            {status.kind === 'ready' && !photos.length && <p className="text-secondary py-16 text-center">No photos found for “{request.query}”.</p>}
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3" aria-label="Photos">
              {photos.map((photo) => (
                <li key={photo.id} className="online-photo group relative">
                  <button
                    type="button"
                    className="block aspect-[16/10] w-full overflow-hidden"
                    style={{ backgroundColor: photo.color }}
                    aria-label={`Use “${photo.alt}” by ${photo.credit.author}`}
                    disabled={!!applying}
                    onClick={() => void apply(photo)}
                  >
                    <img src={photo.thumb} alt="" loading="lazy" decoding="async" draggable={false} className="size-full object-cover" />
                    {applying === photo.id && (
                      <span className="absolute inset-0 grid place-items-center bg-black/35 text-white">
                        <LoaderCircle size={22} className="animate-spin" aria-label="Downloading" />
                      </span>
                    )}
                  </button>
                  <a
                    href={photo.credit.authorUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="online-photo-credit"
                    tabIndex={-1}
                  >
                    {photo.credit.author}
                  </a>
                </li>
              ))}
              {status.kind === 'loading' &&
                Array.from({ length: photos.length ? 3 : 12 }, (_, i) => <li key={`skeleton-${i}`} className="online-photo aspect-[16/10] animate-pulse bg-[rgb(var(--ink)/0.07)]" />)}
            </ul>
            {status.kind === 'error' && <p className="text-secondary pt-4 text-center">{status.message}</p>}
            {hasMore && status.kind === 'ready' && (
              <div className="flex justify-center pt-5">
                <button type="button" className="btn" onClick={() => setRequest({ ...request, page: request.page + 1 })}>
                  Load More
                </button>
              </div>
            )}
          </>
        )}
      </div>
      <footer className="text-tertiary flex shrink-0 items-center justify-between gap-3 border-t border-[rgb(var(--ink)/0.07)] px-5 py-2.5 text-[11.5px]">
        <span>
          Photos from{' '}
          <a href={provider === 'unsplash' ? 'https://unsplash.com/?utm_source=pane_new_tab&utm_medium=referral' : 'https://www.pexels.com/'} target="_blank" rel="noreferrer" className="hover:underline">
            {name}
          </a>
          . Choosing one downloads it to this device.
        </span>
        <button type="button" className="hover:text-[rgb(var(--ink)/0.7)]" onClick={onForgetKey}>
          Change Key
        </button>
      </footer>
    </>
  )
}
