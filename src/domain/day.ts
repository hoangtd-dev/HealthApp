import type { DayKey } from './types'

const pad = (n: number) => String(n).padStart(2, '0')
export const dayKey = (d = new Date()): DayKey => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parseDay = (k: DayKey) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12) }
export const addDays = (k: DayKey, n: number) => { const d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d) }
export const isWeekend = (k: DayKey) => [0, 6].includes(parseDay(k).getDay())
export const timeNow = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}` }

/** Giờ xảy ra của một mục. */
export function entryTime(e: { at?: string; createdAt: string; kind: string; time?: string }) {
  if (e.at) return e.at
  if (e.kind === 'habit' && e.time) return e.time
  const d = new Date(e.createdAt)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function formatDay(k: DayKey) {
  if (k === dayKey()) return 'Hôm nay'
  if (k === addDays(dayKey(), -1)) return 'Hôm qua'
  return parseDay(k).toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' })
}

export function sleepHours(bed: string, wake: string) {
  const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
  return Math.round((((min(wake) - min(bed) + 1440) % 1440) / 60) * 10) / 10
}

export function randomHex(bytes: number) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, '0')).join('')
}
