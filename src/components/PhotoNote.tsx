import { useState, useSyncExternalStore, type FormEvent } from 'react'
import type { Entry } from '../domain/types'
import { updateEntry } from '../storage/db'
import { Photo } from './Photo'
import { Sheet } from './ui'

type Meal = Entry & { kind: 'meal' }
let current: Meal | null = null
const listeners = new Set<() => void>()
const show = (meal: Meal | null) => { current = meal; listeners.forEach((l) => l()) }
/** Mở bảng ghi chú cho ảnh vừa thêm. */
export const askNote = (entry: Entry) => { if (entry.kind === 'meal') show(entry) }

const HINTS = ['ít', 'vừa', 'nhiều', '1 tô', '1 dĩa', '1 ly', 'ít đường', 'ăn ngoài']

function NoteForm({ meal }: { meal: Meal }) {
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  async function save(e: FormEvent) {
    e.preventDefault()
    try {
      if (note.trim()) await updateEntry({ ...meal, note: note.trim() })
      show(null)
    } catch { setError('Chưa lưu được ghi chú. Thử lại nhé.') }
  }
  return (
    <Sheet title="Thêm ghi chú" onClose={() => show(null)}>
      <form onSubmit={(e) => void save(e)}>
        {meal.photoId && <div className="sheet-photo"><Photo id={meal.photoId} /></div>}
        <textarea className="input" rows={2} maxLength={500} aria-label="Ghi chú cho ảnh" value={note}
          placeholder="Không bắt buộc. Ví dụ: phở bò, ít bánh" onChange={(e) => setNote(e.target.value)} />
        <div className="chips small field">
          {HINTS.map((h) => <button type="button" className="chip" key={h} onClick={() => setNote((n) => (n.trim() ? `${n.trim()}, ${h}` : h))}>+ {h}</button>)}
        </div>
        {error && <p className="stale bad">{error}</p>}
        <button className="btn primary block">{note.trim() ? 'Lưu ghi chú' : 'Bỏ qua'}</button>
      </form>
    </Sheet>
  )
}

export function PhotoNoteHost() {
  const meal = useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l) } }, () => current)
  return meal ? <NoteForm key={meal.id} meal={meal} /> : null
}
