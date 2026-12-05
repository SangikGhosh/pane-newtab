/* Minimal IndexedDB wrapper for binary assets (wallpaper originals, thumbnails, custom icons). */

export type AssetStore = 'wallpapers' | 'thumbs' | 'icons'

const STORES: AssetStore[] = ['wallpapers', 'thumbs', 'icons']
let dbPromise: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('pane', 1)
    request.onupgradeneeded = () => {
      for (const name of STORES) if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  return dbPromise
}

async function run<T>(store: AssetStore, mode: IDBTransactionMode, action: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode)
    const request = action(tx.objectStore(store))
    tx.oncomplete = () => resolve(request.result as T)
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

export const assetGet = (store: AssetStore, key: string) => run<Blob | undefined>(store, 'readonly', (s) => s.get(key))
export const assetPut = (store: AssetStore, key: string, blob: Blob) => run<void>(store, 'readwrite', (s) => s.put(blob, key))
export const assetDelete = (store: AssetStore, key: string) => run<void>(store, 'readwrite', (s) => s.delete(key))
export const assetKeys = (store: AssetStore) => run<string[]>(store, 'readonly', (s) => s.getAllKeys())

export async function assetClearAll(): Promise<void> {
  await Promise.all(STORES.map((store) => run<void>(store, 'readwrite', (s) => s.clear())))
}
