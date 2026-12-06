import { configureWidget } from '../actions'
import { ASK_PROVIDERS } from '../defs'
import type { WidgetProps } from '../registry'
import { providerLogo } from './AskWidget'
import { PROVIDERS } from './providers'

export function AskOptions({ widget }: WidgetProps<'ask'>) {
  return (
    <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="AI provider">
      {ASK_PROVIDERS.map((provider) => (
        <button
          key={provider}
          type="button"
          className="ask-option"
          aria-pressed={widget.config.provider === provider}
          onClick={() => configureWidget(widget.id, { provider })}
        >
          <img src={providerLogo(provider)} alt="" draggable={false} />
          {PROVIDERS[provider].name}
        </button>
      ))}
    </div>
  )
}
