import {
  BatteryMedium,
  CalendarCheck,
  CalendarDays,
  Clock3,
  CloudSun,
  Hourglass,
  ListChecks,
  StickyNote,
  Timer,
  type LucideIcon,
} from 'lucide-react'
import type { ComponentType } from 'react'
import type { WidgetSize, Widget, WidgetType } from './defs'
import { BatteryWidget } from './battery/BatteryWidget'
import { CalendarWidget } from './calendar/CalendarWidget'
import { TodayWidget } from './calendar/TodayWidget'
import { ClockWidget } from './clock/ClockWidget'
import { CountdownOptions } from './countdown/CountdownOptions'
import { CountdownWidget } from './countdown/CountdownWidget'
import { FocusOptions } from './focus/FocusOptions'
import { FocusWidget } from './focus/FocusWidget'
import { NoteWidget } from './note/NoteWidget'
import { TasksWidget } from './tasks/TasksWidget'
import { WeatherOptions } from './weather/WeatherOptions'
import { WeatherWidget } from './weather/WeatherWidget'

export interface WidgetProps<T extends WidgetType> {
  widget: Extract<Widget, { type: T }>
  size: WidgetSize
  /** Drawn in the gallery or settings rather than on the board. */
  preview?: boolean
}

interface WidgetEntry<T extends WidgetType> {
  Component: ComponentType<WidgetProps<T>>
  /** The body of Edit Widget…; a widget without one has no such entry. */
  Options?: ComponentType<WidgetProps<T>>
  icon: LucideIcon
}

export const REGISTRY: { [T in WidgetType]: WidgetEntry<T> } = {
  clock: { Component: ClockWidget, icon: Clock3 },
  calendar: { Component: CalendarWidget, icon: CalendarDays },
  today: { Component: TodayWidget, icon: CalendarCheck },
  tasks: { Component: TasksWidget, icon: ListChecks },
  note: { Component: NoteWidget, icon: StickyNote },
  weather: { Component: WeatherWidget, Options: WeatherOptions, icon: CloudSun },
  countdown: { Component: CountdownWidget, Options: CountdownOptions, icon: Hourglass },
  focus: { Component: FocusWidget, Options: FocusOptions, icon: Timer },
  battery: { Component: BatteryWidget, icon: BatteryMedium },
}
