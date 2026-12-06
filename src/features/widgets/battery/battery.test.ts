import { describe, expect, it } from 'vitest'
import { hasBattery } from './battery'

describe('hasBattery', () => {
  it('is false for the desktop signature', () => {
    expect(hasBattery({ charging: true, level: 1, chargingTime: 0, dischargingTime: Infinity })).toBe(false)
  })

  it('is true for a discharging laptop', () => {
    expect(hasBattery({ charging: false, level: 0.6, chargingTime: Infinity, dischargingTime: 7200 })).toBe(true)
  })

  it('is true for a charging laptop', () => {
    expect(hasBattery({ charging: true, level: 0.6, chargingTime: 1800, dischargingTime: Infinity })).toBe(true)
  })
})
