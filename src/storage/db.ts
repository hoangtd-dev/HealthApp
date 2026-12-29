import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { randomHex } from '../domain/day'
import type { DayKey, DayMeta, Entry, EntryData, Photo } from '../domain/types'
import { isDemo, notify } from './local'

interface Schema extends DBSchema {
  entries: { key: string; value: Entry; indexes: { user: string; userDay: [string, string] } }
  photos: { key: string; value: Photo; indexes: { user: string } }
  days: { key: [string, string]; value: DayMeta; indexes: { user: string } }
}

const connections = new Map<string, Promise<IDBPDatabase<Schema>>>()
function db() {
  const name = isDemo() ? 'hd-demo-db' : 'hd-db'
  let conn = connections.get(name)
  if (!conn) {
    conn = openDB<Schema>(name, 1, {
      upgrade(d) {
        const entries = d.createObjectStore('entries', { keyPath: 'id' })
        entries.createIndex('user', 'userId')
        entries.createIndex('userDay', ['userId', 'day'])
        d.createObjectStore('photos', { keyPath: 'id' }).createIndex('user', 'userId')
        d.createObjectStore('days', { keyPath: ['userId', 'day'] }).createIndex('user', 'userId')
      },
    })
    connections.set(name, conn)
  }
  return conn
}

export async function entriesFor(userId: string, day: DayKey) {
  const list = await (await db()).getAllFromIndex('entries', 'userDay', [userId, day])
  return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}
export const allEntries = async (userId: string) => (await db()).getAllFromIndex('entries', 'user', userId)
export const getPhoto = async (id: string) => (await db()).get('photos', id)
export const allPhotos = async (userId: string) => (await db()).getAllFromIndex('photos', 'user', userId)
export const allDayMeta = async (userId: string) => (await db()).getAllFromIndex('days', 'user', userId)
export const getDayMeta = async (userId: string, day: DayKey) => (await db()).get('days', [userId, day])

export async function setDayMeta(meta: DayMeta) { await (await db()).put('days', meta); notify() }

export async function addEntry(userId: string, day: DayKey, data: EntryData, photo?: Omit<Photo, 'id' | 'userId'>, at?: string) {
  const now = new Date().toISOString()
  const id = randomHex(4)
  const d = await db()
  const tx = d.transaction(['entries', 'photos'], 'readwrite')
  let photoId: string | undefined
  if (photo && data.kind === 'meal') {
    photoId = randomHex(8)
    await tx.objectStore('photos').put({ ...photo, id: photoId, userId })
  }
  const entry = { ...data, ...(photoId ? { photoId } : {}), id, userId, day, ...(at ? { at } : {}), createdAt: now, updatedAt: now } as Entry
  await tx.objectStore('entries').put(entry)
  await tx.done
  notify()
  return entry
}

export async function updateEntry(entry: Entry) {
  await (await db()).put('entries', { ...entry, updatedAt: new Date().toISOString() })
  notify()
}

export async function deleteEntries(ids: string[]) {
  const tx = (await db()).transaction(['entries', 'photos'], 'readwrite')
  for (const id of ids) {
    const entry = await tx.objectStore('entries').get(id)
    if (!entry) continue
    if (entry.kind === 'meal' && entry.photoId) await tx.objectStore('photos').delete(entry.photoId)
    await tx.objectStore('entries').delete(id)
  }
  await tx.done
  notify()
}

export async function putRaw(entries: Entry[], photos: Photo[], days: DayMeta[]) {
  const tx = (await db()).transaction(['entries', 'photos', 'days'], 'readwrite')
  await Promise.all([
    ...entries.map((e) => tx.objectStore('entries').put(e)),
    ...photos.map((p) => tx.objectStore('photos').put(p)),
    ...days.map((m) => tx.objectStore('days').put(m)),
  ])
  await tx.done
  notify()
}

export async function deleteUserRows(userId: string) {
  const tx = (await db()).transaction(['entries', 'photos', 'days'], 'readwrite')
  for (const name of ['entries', 'photos', 'days'] as const) {
    const store = tx.objectStore(name)
    for (const key of await store.index('user').getAllKeys(userId)) await store.delete(key as never)
  }
  await tx.done
  notify()
}

export async function clearDb() {
  const tx = (await db()).transaction(['entries', 'photos', 'days'], 'readwrite')
  await Promise.all([tx.objectStore('entries').clear(), tx.objectStore('photos').clear(), tx.objectStore('days').clear()])
  await tx.done
  notify()
}
