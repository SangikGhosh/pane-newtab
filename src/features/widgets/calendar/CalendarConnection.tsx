import { useState } from 'react'
import { Row } from '../../../ui/controls'
import { connect, disconnect, redirectUri, saveGcal, useGcal } from './google'

const GUIDE_URL = 'https://github.com/SangikGhosh/Pane/blob/main/docs/google-calendar-setup.md'

/** The Settings rows for Google Calendar, on the Today widget's page. */
export function CalendarConnection() {
  const state = useGcal()
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const redirect = redirectUri()
  if (!state) return null

  const run = (action: () => Promise<void>) => {
    setError(null)
    action().catch((e: unknown) => setError(e instanceof Error ? e.message : 'Something went wrong.'))
  }
  const commit = async () => {
    if (draft !== null) await saveGcal({ ...state, clientId: draft.trim() })
    setDraft(null)
  }
  const copy = async () => {
    setCopied(await navigator.clipboard.writeText(redirect).then(() => true, () => false))
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <>
      <Row label="Google Calendar">
        <span className="flex items-center gap-2">
          <span className="text-secondary text-[12px]">{error ?? (state.connected ? 'Connected' : 'Not connected')}</span>
          {state.connected ? (
            <button type="button" className="btn" onClick={() => run(disconnect)}>
              Disconnect
            </button>
          ) : (
            <button type="button" className="btn btn-primary" disabled={!(draft ?? state.clientId).trim()} onClick={() => run(async () => {
                await commit()
                await connect()
              })}>
              Connect
            </button>
          )}
        </span>
      </Row>
      <Row label="Client ID" htmlFor="gcal-client-id">
        <input
          id="gcal-client-id"
          className="field"
          type="text"
          spellCheck={false}
          autoComplete="off"
          placeholder="…apps.googleusercontent.com"
          disabled={state.connected}
          value={draft ?? state.clientId}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => void commit()}
          onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && void commit()}
        />
      </Row>
      <Row label="Redirect URI">
        <span className="flex min-w-0 items-center gap-2">
          <code className="text-secondary min-w-0 truncate text-[11.5px]">{redirect}</code>
          <button type="button" className="btn" onClick={() => void copy()}>
            {copied ? 'Copied' : 'Copy'}
          </button>
        </span>
      </Row>
      <Row label="Setup guide">
        <a className="text-[12px] underline" href={GUIDE_URL} target="_blank" rel="noreferrer">
          How to get a client ID
        </a>
      </Row>
    </>
  )
}
