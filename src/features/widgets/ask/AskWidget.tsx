import { ArrowUp, ChevronDown } from 'lucide-react'
import { useRef, useState, type FormEvent, type MouseEvent } from 'react'
import { useSettings } from '../../../state/settings'
import { toast } from '../../../state/ui'
import { useWidgets } from '../../../state/widgets'
import { navigate } from '../../search/search'
import { ASK_PROVIDERS, type AskProvider } from '../defs'
import type { WidgetProps } from '../registry'
import { askTarget, PROVIDERS } from './providers'

/** Google's favicon service, as the shortcut icons use; only the provider's address is sent. */
export const providerLogo = (provider: AskProvider) =>
  `https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&size=128&url=${encodeURIComponent(new URL(PROVIDERS[provider].home).origin)}`

function Logo({ provider }: { provider: AskProvider }) {
  return <img className="ask-logo" src={providerLogo(provider)} alt="" draggable={false} decoding="async" />
}

export function AskWidget({ widget, size, preview }: WidgetProps<'ask'>) {
  const openIn = useSettings((s) => s.settings.general.openIn)
  const [question, setQuestion] = useState('')
  const modifierRef = useRef(false)
  const { provider } = widget.config

  const ask = async (target: AskProvider, newTab: boolean) => {
    const text = question.trim()
    const { url, copy } = askTarget(target, text)
    const name = PROVIDERS[target].name
    if (copy) {
      const copied = await navigator.clipboard.writeText(text).then(() => true, () => false)
      toast(copied ? `Question copied — paste it into ${name}` : `Could not copy the question — open ${name} and type it`)
    }
    navigate(url, newTab || openIn === 'new')
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void ask(provider, modifierRef.current)
  }

  const launch = (event: MouseEvent, target: AskProvider) => void ask(target, event.metaKey || event.ctrlKey)

  return (
    <form className="ask" data-size={size} role="search" aria-label="Ask AI" onSubmit={submit} inert={preview}>
      <div className="ask-row">
        <label className="ask-provider" data-no-drag>
          <Logo provider={provider} />
          <ChevronDown className="ask-chevron" aria-hidden />
          <select
            aria-label="AI provider"
            value={provider}
            onChange={(e) => useWidgets.getState().update(widget.id, { config: { provider: e.target.value } })}
          >
            {ASK_PROVIDERS.map((p) => (
              <option key={p} value={p}>
                {PROVIDERS[p].name}
              </option>
            ))}
          </select>
        </label>
        <input
          className="ask-input"
          data-no-drag
          type="text"
          enterKeyHint="send"
          aria-label={`Ask ${PROVIDERS[provider].name}`}
          placeholder="Ask anything"
          autoComplete="off"
          spellCheck={false}
          maxLength={2000}
          readOnly={preview}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            modifierRef.current = e.metaKey || e.ctrlKey
          }}
        />
        <button type="submit" className="ask-send" data-no-drag aria-label={`Ask ${PROVIDERS[provider].name}`}>
          <ArrowUp aria-hidden />
        </button>
      </div>
      {size === 'large' && (
        <div className="ask-launch" role="group" aria-label="Open in">
          {ASK_PROVIDERS.map((p) => (
            <button key={p} type="button" className="ask-launch-btn" data-no-drag aria-label={`Ask ${PROVIDERS[p].name}`} title={PROVIDERS[p].name} onClick={(e) => launch(e, p)}>
              <Logo provider={p} />
            </button>
          ))}
        </div>
      )}
    </form>
  )
}
