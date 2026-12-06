import { ArrowUp, ChevronDown } from 'lucide-react'
import { useState, type FormEvent, type MouseEvent } from 'react'
import { useSettings } from '../../../state/settings'
import { toast } from '../../../state/ui'
import { navigate } from '../../search/search'
import { configureWidget } from '../actions'
import { ASK_PROVIDERS, type AskProvider } from '../defs'
import type { WidgetProps } from '../registry'
import { askTarget, PROVIDERS } from './providers'

/** Google's favicon service, as the shortcut icons use; only the provider's address is sent. */
export const providerLogo = (provider: AskProvider) =>
  `https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&size=128&url=${encodeURIComponent(new URL(PROVIDERS[provider].home).origin)}`

function Logo({ provider }: { provider: AskProvider }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <span className="ask-logo ask-logo-letter" aria-hidden>{PROVIDERS[provider].name.charAt(0)}</span>
  return <img className="ask-logo" src={providerLogo(provider)} alt="" draggable={false} decoding="async" onError={() => setFailed(true)} />
}

export function AskWidget({ widget, size, preview }: WidgetProps<'ask'>) {
  const openIn = useSettings((s) => s.settings.general.openIn)
  const [question, setQuestion] = useState('')
  const { provider } = widget.config

  const ask = async (target: AskProvider, newTab: boolean) => {
    const text = question.trim()
    const { url, copy } = askTarget(target, text)
    const name = PROVIDERS[target].name
    if (copy) {
      const copied = await navigator.clipboard.writeText(text).then(() => true, () => false)
      toast(copied ? `Question copied — paste it into ${name}` : `Could not copy the question — open ${name} and type it`)
    }
    const inNewTab = newTab || openIn === 'new'
    // Navigating this tab unloads the page, so leave the toast time to be read first.
    if (copy && !inNewTab) await new Promise((resolve) => setTimeout(resolve, 900))
    navigate(url, inNewTab)
  }

  const submit = (event: FormEvent) => event.preventDefault()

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
            onChange={(e) => configureWidget(widget.id, { provider: ASK_PROVIDERS.find((p) => p === e.target.value) ?? provider })}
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
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
            e.preventDefault()
            if (!preview) void ask(provider, e.metaKey || e.ctrlKey)
          }}
        />
        <button type="button" className="ask-send" data-no-drag aria-label={`Ask ${PROVIDERS[provider].name}`} onClick={(e) => launch(e, provider)}>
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
