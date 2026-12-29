import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUser } from '../app/hooks'
import { randomHex } from '../domain/day'
import { ROUTINE_DAYS, ROUTINE_KINDS } from '../domain/labels'
import type { RoutineItem } from '../domain/types'
import { loadRoutine, saveRoutine } from '../storage/local'

const item = (kind: RoutineItem['kind'], label: string, start: string, extra: Partial<RoutineItem> = {}): RoutineItem =>
  ({ id: randomHex(4), kind, label, start, days: 'hang_ngay', fixed: false, ...extra })

const template = () => [
  item('thuc_day', 'Thức dậy', '06:30'), item('an', 'Ăn sáng', '07:00'), item('an', 'Ăn trưa', '12:00'),
  item('tam', 'Tắm', '18:00'), item('an', 'Ăn tối', '19:00'), item('di_ngu', 'Đi ngủ', '22:30'),
]

export function RoutineScreen() {
  const { user } = useUser()
  const navigate = useNavigate()
  const saved = loadRoutine(user!.id)
  const [items, setItems] = useState<RoutineItem[]>(saved?.items ?? template())
  const [note, setNote] = useState(saved?.note ?? '')
  const [error, setError] = useState('')
  const change = (id: string, patch: Partial<RoutineItem>) => setItems((l) => l.map((i) => (i.id === id ? { ...i, ...patch } : i)))

  function save() {
    try {
      const clean = items.filter((i) => i.label.trim() && i.start).sort((a, b) => a.start.localeCompare(b.start))
      saveRoutine(user!.id, { items: clean, note: note.trim(), updatedAt: new Date().toISOString() })
      navigate('/')
    } catch (e) { setError((e as Error).message) }
  }

  return (
    <>
      <h1>Thói quen hằng ngày</h1>
      <p className="muted">Sửa giờ cho đúng với bạn. Đánh dấu "giờ cố định" cho việc không dời được (đi làm, đi học).</p>
      {items.map((i) => (
        <div className="card" key={i.id}>
          <div className="row">
            <label className="field grow">Việc<input value={i.label} onChange={(e) => change(i.id, { label: e.target.value })} /></label>
            <label className="field">Giờ<input type="time" value={i.start} onChange={(e) => change(i.id, { start: e.target.value })} /></label>
          </div>
          <div className="row">
            <select aria-label="Loại" className="grow" style={{ width: 'auto' }} value={i.kind}
              onChange={(e) => change(i.id, { kind: e.target.value as RoutineItem['kind'] })}>
              {Object.entries(ROUTINE_KINDS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <select aria-label="Ngày áp dụng" className="grow" style={{ width: 'auto' }} value={i.days}
              onChange={(e) => change(i.id, { days: e.target.value as RoutineItem['days'] })}>
              {Object.entries(ROUTINE_DAYS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div className="row">
            <label className="check grow"><input type="checkbox" checked={i.fixed} onChange={(e) => change(i.id, { fixed: e.target.checked })} />Giờ cố định</label>
            <button className="small danger" onClick={() => setItems((l) => l.filter((x) => x.id !== i.id))}>Xóa</button>
          </div>
        </div>
      ))}
      <button className="block" onClick={() => setItems((l) => [...l, item('khac', '', '08:00')])}>+ Thêm việc</button>
      <label className="field">Ghi chú thêm<textarea value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="Ví dụ: làm ca đêm thứ 3 và thứ 5" /></label>
      {error && <div className="card error">{error}</div>}
      <button className="primary block" onClick={save}>Lưu thói quen</button>
    </>
  )
}
