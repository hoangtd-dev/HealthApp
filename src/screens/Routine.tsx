import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUser } from '../app/hooks'
import { Icon, type IconName } from '../components/Icon'
import { Banner, Chips, Segmented, Sheet, Switch, TimeField } from '../components/ui'
import { randomHex } from '../domain/day'
import { ROUTINE_DAYS, ROUTINE_KINDS } from '../domain/labels'
import type { RoutineItem } from '../domain/types'
import { loadRoutine, saveRoutine } from '../storage/local'

const item = (kind: RoutineItem['kind'], label: string, start: string): RoutineItem =>
  ({ id: randomHex(4), kind, label, start, days: 'hang_ngay', fixed: false })

const template = () => [
  item('thuc_day', 'Thức dậy', '06:30'), item('an', 'Ăn sáng', '07:00'), item('an', 'Ăn trưa', '12:00'),
  item('tam', 'Tắm', '18:00'), item('an', 'Ăn tối', '19:00'), item('di_ngu', 'Đi ngủ', '22:30'),
]
const ICONS: Record<RoutineItem['kind'], IconName> = {
  thuc_day: 'clock', di_ngu: 'moon', tam: 'shower', an: 'pen', lam_viec_hoc: 'home', van_dong: 'run', khac: 'clock',
}

export function RoutineScreen() {
  const { user } = useUser()
  const navigate = useNavigate()
  const saved = loadRoutine(user!.id)
  const [items, setItems] = useState<RoutineItem[]>(saved?.items ?? template())
  const [note, setNote] = useState(saved?.note ?? '')
  const [draft, setDraft] = useState<RoutineItem | null>(null)
  const [error, setError] = useState('')
  const sorted = [...items].sort((a, b) => a.start.localeCompare(b.start))
  const exists = !!draft && items.some((i) => i.id === draft.id)
  const change = (patch: Partial<RoutineItem>) => setDraft((d) => d && { ...d, ...patch })

  function keep() {
    const clean = { ...draft!, label: draft!.label.trim() }
    setItems((l) => (exists ? l.map((i) => (i.id === clean.id ? clean : i)) : [...l, clean]))
    setDraft(null)
  }
  function save() {
    try {
      saveRoutine(user!.id, { items: sorted, note: note.trim(), updatedAt: new Date().toISOString() })
      navigate('/')
    } catch (e) { setError((e as Error).message) }
  }

  return (
    <>
      {saved && <button className="back" onClick={() => navigate('/settings')}><Icon name="back" />Cài đặt</button>}
      <h1>Thói quen hằng ngày</h1>
      <p className="muted">Chạm vào một việc để đổi giờ. Đã điền sẵn, đúng rồi thì bấm Lưu.</p>
      <div className="list">
        {sorted.map((i) => (
          <button className="item" key={i.id} onClick={() => setDraft(i)}>
            <span className="badge"><Icon name={ICONS[i.kind]} /></span>
            <span className="grow"><strong>{i.label}</strong><small>{ROUTINE_DAYS[i.days]}{i.fixed ? ' · giờ cố định' : ''}</small></span>
            <strong>{i.start}</strong>
            <Icon name="chevron" size={18} />
          </button>
        ))}
        <button className="item" onClick={() => setDraft(item('khac', '', '08:00'))}>
          <span className="badge"><Icon name="plus" /></span><span className="grow"><strong>Thêm việc</strong></span>
        </button>
      </div>
      <label className="field"><span className="field-label">Ghi chú thêm</span>
        <textarea className="input" rows={3} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="Ví dụ: làm ca đêm thứ 3 và thứ 5" />
      </label>
      {error && <Banner tone="error">{error}</Banner>}
      <button className="btn primary block" onClick={save}>Lưu thói quen</button>
      {!saved && <button className="btn ghost block" onClick={() => navigate('/')}>Để sau</button>}

      {draft && (
        <Sheet title={exists ? 'Sửa việc' : 'Thêm việc'} onClose={() => setDraft(null)}>
          <Chips label="Loại" value={draft.kind} options={Object.entries(ROUTINE_KINDS)}
            onChange={(k) => change({ kind: k as RoutineItem['kind'], label: !draft.label || Object.values(ROUTINE_KINDS).includes(draft.label) ? ROUTINE_KINDS[k as RoutineItem['kind']] : draft.label })} />
          <input className="input field" aria-label="Tên việc" placeholder="Tên việc" maxLength={80} value={draft.label} onChange={(e) => change({ label: e.target.value })} />
          <div className="times"><TimeField label="Giờ bắt đầu" value={draft.start} onChange={(start) => change({ start })} /></div>
          <Segmented label="Ngày áp dụng" value={draft.days} options={ROUTINE_DAYS} onChange={(days) => change({ days })} />
          <div className="field"><Switch label="Giờ cố định" hint="Đi làm, đi học… không dời được" checked={draft.fixed} onChange={(fixed) => change({ fixed })} /></div>
          <button className="btn primary block" disabled={!draft.label.trim() || !draft.start} onClick={keep}>Xong</button>
          {exists && <button className="btn danger block" onClick={() => { setItems((l) => l.filter((x) => x.id !== draft.id)); setDraft(null) }}>Xóa việc này</button>}
        </Sheet>
      )}
    </>
  )
}
