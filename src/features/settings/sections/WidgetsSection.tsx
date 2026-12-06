import { BIG_CLOCK_STYLES, CLOCK_FONTS, CLOCK_STYLES, DEFAULT_SETTINGS, LIMITS } from '../../../state/settings'
import { Group, Row, Segmented, SegmentedRow, SliderRow, ToggleRow } from '../../../ui/controls'
import { BIG_FACES, BigClockView, DigitArt } from '../../clock/BigClock'
import { fontFor, FONTS } from '../../clock/fonts'
import { ClockFace, FACES, faceSize, faceSizes } from '../../clock/faces'
import { CITIES, cityList, hourText, pad2, useNow } from '../../clock/time'
import { useBoardUI } from '../../../state/board'
import { addWidget } from '../../widgets/actions'
import { Gallery } from '../../widgets/Gallery'
import { CalendarConnection } from '../../widgets/calendar/CalendarConnection'
import { StocksAccess } from '../../widgets/stocks/StocksAccess'
import { useSection } from '../useSection'

export function WidgetsSection() {
  const [clock, set] = useSection('clock')
  const [widgets, setWidgets] = useSection('widgets')
  const now = useNow(clock.seconds)
  const columns = useBoardUI((s) => s.grid.cols)
  const sizes = faceSizes(clock.style, columns)

  return (
    <>
      {!clock.simple && (
        <Group title="Add a Widget" card={false} footer="Choose one to add it to this page. Right-click a widget to resize or edit it.">
          <Gallery columns={2} onAdd={(type) => addWidget(type)} />
        </Group>
      )}

      <Group
        card={false}
        footer={clock.simple ? 'Only the wallpaper and a large clock. The settings button appears when you point at its corner.' : 'Clocks are widgets: add as many as you like and drag them anywhere.'}
      >
        <Segmented
          label="Clock mode"
          value={clock.simple ? 'simple' : 'widget'}
          onChange={(mode) => set({ simple: mode === 'simple' })}
          options={[
            { value: 'widget', label: 'Widget' },
            { value: 'simple', label: 'Simple' },
          ]}
        />
      </Group>

      {clock.simple ? simpleOptions() : widgetOptions()}

      <Group title="Time">
        <ToggleRow label="24-hour time" checked={clock.hour24} onChange={(hour24) => set({ hour24 })} />
        <ToggleRow label="Seconds" checked={clock.seconds} onChange={(seconds) => set({ seconds })} />
      </Group>

      <Group title="Weather">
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

      <Group title="Connections">
        <StocksAccess />
        <CalendarConnection />
      </Group>
    </>
  )

  function widgetOptions() {
    return (
      <>
        <Group title="Style for New Clocks" card={false}>
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Style for new clocks">
            {CLOCK_STYLES.map((style) => {
              const { name, w, h } = FACES[style]
              return (
                <button
                  key={style}
                  type="button"
                  className="clock-option"
                  aria-pressed={clock.style === style}
                  onClick={() => set({ style })}
                >
                  <span className="grid h-[78px] place-items-center">
                    <ClockFace style={style} unit={`${Math.min(54, 100 / w, 74 / h)}px`} now={now} clock={clock} preview />
                  </span>
                  {name}
                </button>
              )
            })}
          </div>
        </Group>
        {sizes.length > 1 && (
          <Group title="Size for New Clocks" card={false} footer="Clocks already on the board keep their own face; change it with Edit Widget.">
            <Segmented
              label="Size for new clocks"
              value={faceSize(clock.style, clock.size, columns)}
              onChange={(size) => set({ size })}
              options={sizes.map((size) => ({ value: size, label: size[0]!.toUpperCase() + size.slice(1) }))}
            />
          </Group>
        )}
        {clock.style === 'world' && citiesGroup(4)}
      </>
    )
  }

  /** The first `count` world-clock cities, shared by the World face and the Lock Screen widgets. */
  function citiesGroup(count: number, footer?: string) {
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

  function simpleOptions() {
    const sample = `${hourText(now.getHours(), clock.hour24)}:${pad2(now.getMinutes())}`
    return (
      <>
        <Group title="Style" card={false}>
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
        {clock.bigStyle === 'lockscreen' &&
          clock.widgets &&
          citiesGroup(2, 'The widgets show this month, two world clocks, and how much of today, this week and this year has passed.')}
      </>
    )
  }
}
