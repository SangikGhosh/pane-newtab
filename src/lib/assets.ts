import { assetGet, type AssetStore } from './idb'

/* Object URLs for IndexedDB blobs, created once per page and revoked when the asset goes away. */

const cache = new Map<string, Promise<string | null>>()

export function assetUrl(store: AssetStore, id: string): Promise<string | null> {
  const key = `${store}:${id}`
  let entry = cache.get(key)
  if (!entry) {
    entry = assetGet(store, id).then((blob) => (blob ? URL.createObjectURL(blob) : null))
    entry.then((url) => url === null && cache.delete(key))
    cache.set(key, entry)
  }
  return entry
}

export function releaseAsset(store: AssetStore, id: string): void {
  const key = `${store}:${id}`
  cache.get(key)?.then((url) => url && URL.revokeObjectURL(url))
  cache.delete(key)
}
