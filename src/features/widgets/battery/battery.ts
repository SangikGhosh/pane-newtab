export interface BatteryReading {
  charging: boolean
  level: number
  chargingTime: number
  dischargingTime: number
}

/** Desktops report a battery that is always full, charging and never discharging; that is no battery. */
export function hasBattery(b: BatteryReading): boolean {
  return !(b.charging && b.level === 1 && b.chargingTime === 0 && b.dischargingTime === Infinity)
}
