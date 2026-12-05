export const isExtension = typeof chrome !== 'undefined' && Boolean(chrome.runtime?.id)

export function uid(): string {
  return crypto.randomUUID()
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
