import type { Photo } from './core'

const STORE = 'photos'

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('cv-outil', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await database()
  return new Promise((resolve, reject) => {
    const request = action(db.transaction(STORE, mode).objectStore(STORE))
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export function savePhoto(name: string, photo: Photo): Promise<IDBValidKey> {
  return run('readwrite', (store) => store.put(photo, name))
}

export async function loadPhoto(name: string): Promise<Photo | null> {
  return (await run<Photo | undefined>('readonly', (store) => store.get(name))) ?? null
}

export async function photoFromFile(file: File): Promise<Photo> {
  const extension = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : ''
  return { bytes: new Uint8Array(await file.arrayBuffer()), extension }
}
