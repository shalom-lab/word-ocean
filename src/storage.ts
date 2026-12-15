import { type Entry, key, newer } from './learning'

let db: Promise<IDBDatabase> | undefined
function open() {
  return db ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('word-ocean-study', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('entries')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const connection = request.result
      connection.onclose = () => { db = undefined }
      connection.onversionchange = () => { connection.close(); db = undefined }
      resolve(connection)
    }
  }).catch(error => { db = undefined; throw error })
}

export async function readAll(): Promise<Entry[]> {
  const database = await open()
  return new Promise((resolve, reject) => {
    const req = database.transaction('entries').objectStore('entries').getAll()
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

// Compare inside the same transaction, including writes from other tabs and background downloads.
export async function save(rows: Entry[]): Promise<void> {
  if (!rows.length) return
  const database = await open()
  return new Promise((resolve, reject) => {
    const tx = database.transaction('entries', 'readwrite')
    const store = tx.objectStore('entries')
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
    for (const row of rows) {
      const id = key(row)
      const req = store.get(id)
      req.onsuccess = () => { if (newer(row, req.result)) store.put(row, id) }
    }
  })
}
