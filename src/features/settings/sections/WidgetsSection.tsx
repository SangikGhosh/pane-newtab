import { ChevronLeft, Plus } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type ComponentType } from 'react'
import { useEscape } from '../../../lib/useEscape'
import { useBoardUI } from '../../../state/board'
import { BIG_CLOCK_STYLES, CLOCK_FONTS, DEFAULT_SETTINGS, LIMITS } from '../../../state/settings'
import { useUI } from '../../../state/ui'
import { newWidget, useWidgets } from '../../../state/widgets'
import { Group, Row, SegmentedRow, SliderRow, ToggleRow } from '../../../ui/controls'
import { BIG_FACES, BigClockView, DigitArt } from '../../clock/BigClock'
import { FACES } from '../../clock/faces'
import { fontFor, FONTS } from '../../clock/fonts'
import { CITIES, cityList, hourText, pad2, useNow } from '../../clock/time'
import { addWidget, SIZE_LABELS, widgetSizes } from '../../widgets/actions'
import { Gallery, isOnBoard, Preview, type GalleryEntry } from '../../widgets/Gallery'
import { CalendarConnection } from '../../widgets/calendar/CalendarConnection'
import { PLATE_KEYS, WIDGET_DEFS, type PlatedType, type Widget, type WidgetType } from '../../widgets/defs'
import { NoteOptions } from '../../widgets/note/NoteOptions'
import { REGISTRY, type WidgetProps } from '../../widgets/registry'
import { useSection } from '../useSection'
import { BoldColoursSettings } from './BoldColours'

const ABOUT: Record<WidgetType, string> = {
  clock: 'The time, in this style.',
  calendar: 'This month at a glance, with today marked.',
  today: 'Today’s weekday and date, and with Google Calendar connected, what is still to come today.',
  tasks: 'A titled checklist, kept on this device.',
  note: 'A coloured note you write on in place. Add as many as you like.',
  weather: 'Current conditions and the forecast for a place you choose, from Open-Meteo.',
  countdown: 'Days to a date you choose, or hours on the day itself.',
  focus: 'A focus and break timer with the minutes you choose.',
  battery: 'This device’s charge, and whether it is charging.',
}

/** The first `count` world-clock cities, shared by the World face and the Lock Screen widgets. */
function Cities({ count, footer }: { count: number; footer?: string }) {
  const [clock, set] = useSection('clock')
  const cities = cityList(clock.cities)
  return (
    <Group title="Cities" footer={footer}>
      {cities.slice(0, count).map((city, i) => (
        <Row key={i} label={`City ${i + 1}`} htmlFor={`clock-city-${i}`}>
          <select
            id={`clock-city-${i}`}
            className="select"
            value={city}
            onChange={(event) => set({ cities: cities.map((c, j) => (j === i ? event.target.value : c)).join(',') })}
          >
            {Object.entries(CITIES).map(([id, { name }]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </Row>
      ))}
    </Group>
  )
}

type Plate = 'frosted' | 'adaptive'
type Tint = 'auto' | 'light' | 'dark'

/**
 * A widget's background, set as the icons' plates are: frosted or clear glass, and how opaque. With
 * `tint`, a frosted background can also be always light or dark.
 */
function Background({
  footer,
  plate,
  opacity,
  defaultOpacity,
  tint,
  onChange,
}: {
  footer: string
  plate: Plate
  opacity: number
  defaultOpacity: number
  tint?: Tint
  onChange: (patch: { plate?: Plate; opacity?: number; tint?: Tint }) => void
}) {
  return (
    <Group title="Background" footer={footer}>
      <SegmentedRow
        label="Background"
        value={plate}
        onChange={(plate) => onChange({ plate })}
        options={[
          { value: 'frosted', label: 'Frosted' },
          { value: 'adaptive', label: 'Glass' },
        ]}
      />
      {tint && plate === 'frosted' && (
        <SegmentedRow
          label="Tint"
          value={tint}
          onChange={(tint) => onChange({ tint })}
          options={[
            { value: 'auto', label: 'Auto' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
      )}
      <SliderRow label="Background opacity" value={opacity} min={0} max={100} defaultValue={defaultOpacity} format={(v) => `${v}%`} onChange={(opacity) => onChange({ opacity })} />
    </Group>
  )
}

function BoldBackground() {
  const [clock, set] = useSection('clock')
  return (
    <Background
      footer="For every Bold clock."
      plate={clock.boldPlate}
      opacity={clock.boldOpacity}
      defaultOpacity={DEFAULT_SETTINGS.clock.boldOpacity}
      onChange={({ plate, opacity }) => set({ ...(plate && { boldPlate: plate }), ...(opacity !== undefined && { boldOpacity: opacity }) })}
    />
  )
}

/** The background of a widget that has one to set, for every widget of its type. */
function PlateBackground({ type, every }: { type: PlatedType; every: string }) {
  const [widgets, set] = useSection('widgets')
  const keys = PLATE_KEYS[type]
  const plate = widgets[keys.plate]
  return (
    <Background
      footer={plate === 'frosted' ? `For ${every}. Auto follows the light or dark theme.` : `For ${every}.`}
      plate={plate}
      opacity={widgets[keys.opacity]}
      defaultOpacity={DEFAULT_SETTINGS.widgets[keys.opacity]}
      tint={widgets[keys.tint]}
      onChange={({ plate, opacity, tint }) =>
        set({ ...(plate && { [keys.plate]: plate }), ...(opacity !== undefined && { [keys.opacity]: opacity }), ...(tint && { [keys.tint]: tint }) })
      }
    />
  )
}

function Time({ footer }: { footer?: string }) {
  const [clock, set] = useSection('clock')
  return (
    <Group title="Time" footer={footer}>
      <ToggleRow label="24-hour time" checked={clock.hour24} onChange={(hour24) => set({ hour24 })} />
      <ToggleRow label="Seconds" checked={clock.seconds} onChange={(seconds) => set({ seconds })} />
    </Group>
  )
}

/** A widget on the board as a gallery entry: its clock face's name, or its type's. */
function entryOf(widget: Widget): GalleryEntry {
  const name = widget.type === 'clock' ? FACES[widget.config.style].name : WIDGET_DEFS[widget.type].name
  return { type: widget.type, name, config: widget.config }
}

/**
 * One widget's page: a large preview, Add, and the settings that widget uses. Opened from a widget
 * on the board (`widget`), it also has that widget's own options.
 */
function WidgetPage({ entry, widget, onBack }: { entry: GalleryEntry; widget?: Widget; onBack: () => void }) {
  const [widgets, setWidgets] = useSection('widgets')
  const cols = useBoardUI((s) => s.grid.cols)
  const placed = useWidgets((s) => isOnBoard(s.widgets, entry))
  const ref = useRef<HTMLDivElement>(null)
  useEscape(onBack)

  useLayoutEffect(() => {
    ref.current?.closest('.panel-scroll')?.scrollTo({ top: 0 })
  }, [])

  const { type, name, config } = entry
  const base = newWidget(type, DEFAULT_SETTINGS)
  const sample = { ...base, config: { ...base.config, ...config } } as Widget
  const sizes = widgetSizes(sample, cols).map((size) => SIZE_LABELS[size])
  const Options = REGISTRY[type].Options as ComponentType<WidgetProps<WidgetType>> | undefined

  return (
    <div ref={ref} className="flex flex-col gap-5">
      <button type="button" className="btn btn-quiet -my-1 -ml-2 self-start !px-2" onClick={onBack}>
        <ChevronLeft size={16} strokeWidth={2} aria-hidden />
        Widgets
      </button>

      <div className="widget-page-preview">
        <Preview type={type} name={name} config={config} box={{ w: 300, h: 150 }} />
      </div>

      <div className="flex items-start justify-between gap-3 px-1">
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold tracking-[-0.01em]">{name}</h3>
          <p className="text-secondary pt-0.5 text-[12px] leading-snug">{ABOUT[type]}</p>
        </div>
        {!placed && !widget && (
          <button type="button" className="btn btn-primary shrink-0" onClick={() => addWidget(type, undefined, config)}>
            <Plus size={15} strokeWidth={2.4} aria-hidden />
            Add
          </button>
        )}
      </div>

      {widget && Options && (
        <Group title="This Widget" footer="Only for this widget.">
          <div className="p-3">
            <Options widget={widget} size={widget.size} />
          </div>
        </Group>
      )}
      {type === 'clock' && config && 'style' in config && config.style === 'bold-digital' && <BoldColoursSettings />}
      {type === 'clock' && <Time footer="For every clock." />}
      {type === 'clock' && config && 'style' in config && config.style === 'world' && <Cities count={4} footer="Shown by every World clock." />}
      {type === 'clock' && config && 'style' in config && config.style === 'bold-digital' && <BoldBackground />}
      {type === 'weather' && (
        <Group title="Weather" footer="For every Weather widget.">
          <SegmentedRow
            label="Temperature"
            value={widgets.units}
            onChange={(units) => setWidgets({ units })}
            options={[
              { value: 'c', label: '°C' },
              { value: 'f', label: '°F' },
            ]}
          />
        </Group>
      )}
      {widget?.type === 'note' && <NoteOptions widget={widget} size={widget.size} />}
      {type === 'tasks' && <PlateBackground type="tasks" every="every Tasks list" />}
      {type === 'calendar' && <PlateBackground type="calendar" every="every Calendar" />}
      {type === 'today' && (
        <Group title="Google Calendar" footer="Today shows your events once it is connected.">
          <CalendarConnection />
        </Group>
      )}

      <p className="text-tertiary px-1 text-[11.5px] leading-snug">
        {sizes.length > 1 ? `Comes in ${sizes.join(', ')}: right-click it on the board to resize it.` : `Comes in ${sizes[0]}.`}
      </p>
    </div>
  )
}

export function WidgetsSection() {
  const [clock, set] = useSection('clock')
  const now = useNow(clock.seconds)
  const [open, setOpen] = useState<GalleryEntry | null>(null)
  // A widget on the board whose Edit Widget… opened its page.
  const pageId = useUI((s) => s.widgetPage)
  const editing = useWidgets((s) => s.widgets.find((w) => w.id === pageId))
  const list = useRef<HTMLDivElement>(null)
  const listScroll = useRef(0)
  const onPage = Boolean(open || editing)

  // Back from a widget's page, the list is where it was left.
  useLayoutEffect(() => {
    if (!onPage) list.current?.closest('.panel-scroll')?.scrollTo({ top: listScroll.current })
  }, [onPage])

  if (clock.simple) {
    return (
      <>
        {simpleOptions()}
        <Time />
      </>
    )
  }

  if (editing) {
    const back = () => {
      useUI.getState().closeWidgetPage()
      setOpen(null)
    }
    return <WidgetPage key={editing.id} entry={entryOf(editing)} widget={editing} onBack={back} />
  }
  if (open) return <WidgetPage key={open.name} entry={open} onBack={() => setOpen(null)} />

  return (
    <div ref={list}>
      <Group
        title="Add a Widget"
        card={false}
        footer="Point at a widget and choose Add to put it on this page; a widget already on the board has no Add, but you can add any number of Sticky Notes. Choose the widget itself for its settings."
      >
        <Gallery
          columns={2}
          onAdd={(type, config) => addWidget(type, undefined, config)}
          onOpen={(entry) => {
            listScroll.current = list.current?.closest('.panel-scroll')?.scrollTop ?? 0
            setOpen(entry)
          }}
        />
      </Group>
    </div>
  )

  function simpleOptions() {
    const sample = `${hourText(now.getHours(), clock.hour24)}:${pad2(now.getMinutes())}`
    return (
      <>
        <Group title="Style" card={false} footer="Simple mode shows only the wallpaper and a large clock. The settings button appears when you point at its corner.">
          <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Large clock style">
            {BIG_CLOCK_STYLES.map((style) => (
              <button key={style} type="button" className="clock-option" aria-pressed={clock.bigStyle === style} onClick={() => set({ bigStyle: style })}>
                <span className="big-preview">
                  <BigClockView style={style} now={now} clock={clock} fontSize={`${34 * BIG_FACES[style].k}px`} preview />
                </span>
                {BIG_FACES[style].name}
              </button>
            ))}
          </div>
        </Group>
        <Group
          title="Font"
          card={false}
          footer={
            clock.bigStyle === 'flip' && !FONTS[fontFor('flip', clock.font)].family
              ? `Flip cards show SF Pro in place of ${FONTS[fontFor('flip', clock.font)].name}.`
              : 'SF Pro is used on Apple devices; elsewhere its stand-in is Inter.'
          }
        >
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Clock font">
            {CLOCK_FONTS.map((font) => {
              const shown = fontFor(clock.bigStyle, font)
              return (
                <button key={font} type="button" className="clock-option font-option" aria-pressed={clock.font === font} onClick={() => set({ font })}>
                  <span className="grid h-10 place-items-center text-[22px]">
                    <DigitArt text={sample} font={shown} variant="solid" />
                  </span>
                  {font === 'auto' ? 'Style Default' : FONTS[shown].name}
                </button>
              )
            })}
          </div>
        </Group>
        <Group>
          <SliderRow
            label="Size"
            value={clock.bigSize}
            min={LIMITS.clock.bigSize[0]}
            max={LIMITS.clock.bigSize[1]}
            defaultValue={DEFAULT_SETTINGS.clock.bigSize}
            format={(v) => `${v}%`}
            onChange={(bigSize) => set({ bigSize })}
          />
          <ToggleRow label="Show date" checked={clock.showDate} onChange={(showDate) => set({ showDate })} />
          {clock.bigStyle === 'lockscreen' && <ToggleRow label="Widgets" checked={clock.widgets} onChange={(widgets) => set({ widgets })} />}
        </Group>
        {clock.bigStyle === 'lockscreen' && clock.widgets && (
          <Cities count={2} footer="The widgets show this month, two world clocks, and how much of today, this week and this year has passed." />
        )}
      </>
    )
  }
}
