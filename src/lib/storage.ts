import { isExtension } from './env'

/*
 * Small settings/metadata store. Uses chrome.storage.local inside the extension and
 * localStorage when the page runs on the Vite dev server.
 */

type Items = Record<string, unknown>
type ChangeListener = (changes: Items) => void

const PREFIX = 'pane:store:'

export async function storageGet(keys: string[]): Promise<Items> {
  if (isExtension) return chrome.storage.local.get(keys)
  const items: Items = {}
  for (const key of keys) {
    const raw = localStorage.getItem(PREFIX + key)
    if (raw !== null) items[key] = JSON.parse(raw)
  }
  return items
}

export async function storageSet(items: Items): Promise<void> {
  if (isExtension) return chrome.storage.local.set(items)
  for (const [key, value] of Object.entries(items)) localStorage.setItem(PREFIX + key, JSON.stringify(value))
}

export async function storageClear(): Promise<void> {
  if (isExtension) return chrome.storage.local.clear()
  for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key)
}

export async function storageRemoveWhere(match: (key: string) => boolean): Promise<void> {
  if (isExtension) return chrome.storage.local.remove(Object.keys(await chrome.storage.local.get(null)).filter(match))
  for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX) && match(key.slice(PREFIX.length))) localStorage.removeItem(key)
}

/** Fires when another tab changes storage, so every open new tab stays in sync. */
export function onExternalChange(listener: ChangeListener): () => void {
  if (isExtension) {
    const handler = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area !== 'local') return
      const items: Items = {}
      for (const [key, change] of Object.entries(changes)) items[key] = change.newValue
      listener(items)
    }
    chrome.storage.onChanged.addListener(handler)
    return () => chrome.storage.onChanged.removeListener(handler)
  }
  const handler = (event: StorageEvent) => {
    if (!event.key?.startsWith(PREFIX)) return
    listener({ [event.key.slice(PREFIX.length)]: event.newValue === null ? undefined : JSON.parse(event.newValue) })
  }
  window.addEventListener('storage', handler)
  return () => window.removeEventListener('storage', handler)
}
