import { AnimatePresence, m } from 'motion/react'
import { ChevronRight } from 'lucide-react'
import { useId, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { spring } from '../design/motion'

/** `card={false}` drops the inset card, for a control that already has its own shape. */
export function Group({ title, footer, card = true, children }: { title?: string; footer?: ReactNode; card?: boolean; children: ReactNode }) {
  return (
    <section>
      {title && <h3 className="text-secondary px-1 pb-1.5 text-[12px] font-semibold">{title}</h3>}
      <div className={card ? 'group' : undefined}>{children}</div>
      {footer && <p className="text-tertiary px-1 pt-1.5 text-[11.5px] leading-snug">{footer}</p>}
    </section>
  )
}

export function Row({ label, htmlFor, children }: { label: ReactNode; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 px-3 py-1.5">
      <label htmlFor={htmlFor} className="min-w-0 truncate">
        {label}
      </label>
      {children}
    </div>
  )
}

export function Switch({ id, checked, onChange, label }: { id?: string; checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="switch"
      onClick={() => onChange(!checked)}
    />
  )
}

export function ToggleRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId()
  return (
    <Row label={label} htmlFor={id}>
      <Switch id={id} checked={checked} onChange={onChange} />
    </Row>
  )
}

interface SliderRowProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  /** Restored on double-click, as on macOS. */
  defaultValue?: number
  format?: (value: number) => string
  onChange: (value: number) => void
}

export function SliderRow({ label, value, min, max, step = 1, defaultValue, format = String, onChange }: SliderRowProps) {
  const id = useId()
  const percent = ((value - min) / (max - min)) * 100
  return (
    <div className="px-3 pt-2.5 pb-2">
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} className="text-secondary text-[12px] tabular-nums">
          {format(value)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="slider"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--p': `${percent}%` } as CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
        onDoubleClick={() => defaultValue !== undefined && onChange(defaultValue)}
      />
    </div>
  )
}

export interface SegmentOption<T extends string> {
  value: T
  label: string
  icon?: ReactNode
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  className = '',
}: {
  value: T
  options: SegmentOption<T>[]
  onChange: (value: T) => void
  label: string
  className?: string
}) {
  const index = options.findIndex((option) => option.value === value)
  const move = (event: KeyboardEvent, index: number) => {
    const delta = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
    if (!delta) return
    event.preventDefault()
    const next = options[(index + delta + options.length) % options.length]!
    onChange(next.value)
    ;(event.currentTarget.parentElement?.children[(index + delta + options.length) % options.length] as HTMLElement)?.focus()
  }
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`segmented ${className}`}
      style={{ '--seg-n': options.length, '--seg-i': index } as CSSProperties}
    >
      {index >= 0 && <span className="segmented-thumb" aria-hidden />}
      {options.map((option, index) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(e) => move(e, index)}
          >
            <span className="relative inline-flex items-center justify-center gap-1.5">
              {option.icon}
              {option.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function SegmentedRow<T extends string>(props: Parameters<typeof Segmented<T>>[0]) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 px-3 py-1.5">
      <span className="shrink-0">{props.label}</span>
      <Segmented {...props} className="min-w-0" />
    </div>
  )
}

export function Disclosure({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="text-secondary flex h-10 w-full items-center justify-between rounded-[inherit] px-3 text-left transition-colors hover:text-[rgb(var(--ink)/0.85)]"
      >
        {label}
        <ChevronRight size={14} strokeWidth={2.2} className="transition-transform duration-300 ease-[var(--ease-spring)]" style={{ transform: open ? 'rotate(90deg)' : undefined }} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <m.div
            id={id}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={spring.default}
            className="overflow-hidden"
          >
            <div className="rows border-t border-[rgb(var(--ink)/0.07)]">{children}</div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}
