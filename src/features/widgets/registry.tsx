import {
  BatteryMedium,
  CalendarCheck,
  CalendarDays,
  Clock3,
  CloudSun,
  Hourglass,
  ListChecks,
  Music,
  Sparkles,
  Timer,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react'
import type { ComponentType } from 'react'
import type { WidgetSize, Widget, WidgetType } from './defs'
import { AskOptions } from './ask/AskOptions'
import { AskWidget } from './ask/AskWidget'
import { BatteryWidget } from './battery/BatteryWidget'
import { CalendarWidget } from './calendar/CalendarWidget'
import { TodayWidget } from './calendar/TodayWidget'
import { ClockOptions } from './clock/ClockOptions'
import { ClockWidget } from './clock/ClockWidget'
import { CountdownOptions } from './countdown/CountdownOptions'
import { CountdownWidget } from './countdown/CountdownWidget'
import { FocusOptions } from './focus/FocusOptions'
import { FocusWidget } from './focus/FocusWidget'
import { MusicWidget } from './music/MusicWidget'
import { StocksOptions } from './stocks/StocksOptions'
import { StocksWidget } from './stocks/StocksWidget'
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
  clock: { Component: ClockWidget, Options: ClockOptions, icon: Clock3 },
  calendar: { Component: CalendarWidget, icon: CalendarDays },
  today: { Component: TodayWidget, icon: CalendarCheck },
  tasks: { Component: TasksWidget, icon: ListChecks },
  ask: { Component: AskWidget, Options: AskOptions, icon: Sparkles },
  weather: { Component: WeatherWidget, Options: WeatherOptions, icon: CloudSun },
  stocks: { Component: StocksWidget, Options: StocksOptions, icon: TrendingUp },
  countdown: { Component: CountdownWidget, Options: CountdownOptions, icon: Hourglass },
  focus: { Component: FocusWidget, Options: FocusOptions, icon: Timer },
  battery: { Component: BatteryWidget, icon: BatteryMedium },
  music: { Component: MusicWidget, icon: Music },
}
