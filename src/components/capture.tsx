import { useState, type ChangeEvent, type ReactNode } from 'react'
import { dayKey } from '../domain/day'
import type { DayKey } from '../domain/types'
import { addEntry, entriesFor } from '../storage/db'
import { compressImage } from '../storage/image'
import { askNote } from './PhotoNote'
import { ask } from './ui'

export const MAX_PHOTOS = 12

/** Nút chọn/chụp ảnh: nén rồi lưu vào ngày đã cho. */
export function PhotoButton({ userId, day, camera, className, label, onDone, children }: {
  userId: string; day: () => DayKey; camera: boolean; className: string; label: string; onDone?: () => void; children: ReactNode
}) {
  const [busy, setBusy] = useState(false)
  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBusy(true)
    try {
      const target = day()
      const photos = (await entriesFor(userId, target)).filter((e) => e.kind === 'meal' && e.photoId).length
      if (photos >= MAX_PHOTOS) throw new Error(`Đã đủ ${MAX_PHOTOS} ảnh cho một ngày.`)
      const taken = new Date(file.lastModified)
      const at = dayKey(taken) === target ? `${String(taken.getHours()).padStart(2, '0')}:${String(taken.getMinutes()).padStart(2, '0')}` : undefined
      const entry = await addEntry(userId, target, { kind: 'meal', note: '' }, await compressImage(file), at)
      onDone?.()
      askNote(entry)
    } catch (e) {
      const full = (e as Error).name === 'QuotaExceededError'
      await ask({ title: 'Chưa lưu được ảnh', body: full ? 'Bộ nhớ máy đã đầy.' : (e as Error).message, ok: 'Đã hiểu' })
    }
    setBusy(false)
  }
  return (
    <label className={`${className}${busy ? ' busy' : ''}`}>
      {children}
      <input className="sr-only" type="file" accept="image/*" capture={camera ? 'environment' : undefined}
        aria-label={label} disabled={busy} onChange={pick} />
    </label>
  )
}
