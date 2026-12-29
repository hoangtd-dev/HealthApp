import { useState, type FormEvent } from 'react'
import { sleepHours, timeNow } from '../domain/day'
import { INTENSITY_LABELS, QUALITY_LABELS } from '../domain/labels'
import type { Entry, EntryData } from '../domain/types'
import { Chips, Segmented, Sheet, Stepper, TimeField } from './ui'

export type FormKind = Entry['kind']
const TITLES: Record<FormKind, string> = { meal: 'Món ăn / đồ uống', water: 'Lượng nước', sleep: 'Giấc ngủ', exercise: 'Vận động', habit: 'Việc trong ngày' }
const EXERCISES = ['Đi bộ', 'Chạy bộ', 'Đạp xe', 'Bơi', 'Yoga', 'Tập gym', 'Làm việc nhà']
const HABITS = ['Tắm', 'Đánh răng', 'Uống thuốc', 'Thiền', 'Đọc sách']
const OTHER = 'Khác'

export function EntryForm({ kind, initial, preset, onSave, onDelete, onClose }: {
  kind: FormKind; initial?: Entry; preset?: string; onSave: (d: EntryData) => void; onDelete?: () => void; onClose: () => void
}) {
  const v = (initial ?? {}) as Partial<Record<string, string | number>>
  const list = kind === 'habit' ? HABITS : EXERCISES
  const firstName = String((kind === 'habit' ? v.label : v.name) ?? preset ?? list[0])
  const [state, setState] = useState({
    note: String(v.note ?? ''), ml: String(v.ml ?? 250), bedTime: String(v.bedTime ?? '22:30'), wakeTime: String(v.wakeTime ?? '06:30'),
    quality: String(v.quality ?? 'thuong'), choice: list.includes(firstName) ? firstName : OTHER,
    custom: list.includes(firstName) ? '' : firstName, minutes: String(v.minutes ?? 30),
    intensity: String(v.intensity ?? 'vua'), time: String(v.time ?? timeNow()),
  })
  const set = (patch: Partial<typeof state>) => setState((s) => ({ ...s, ...patch }))
  const name = state.choice === OTHER ? state.custom.trim() : state.choice
  const hasPhoto = initial?.kind === 'meal' && !!initial.photoId
  const valid = {
    meal: hasPhoto || !!state.note.trim(),
    water: Number(state.ml) >= 1,
    sleep: !!state.bedTime && !!state.wakeTime,
    exercise: !!name && Number(state.minutes) >= 1,
    habit: !!name && !!state.time,
  }[kind]

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    if (kind === 'meal') onSave({ kind, note: state.note.trim(), photoId: initial?.kind === 'meal' ? initial.photoId : undefined })
    else if (kind === 'water') onSave({ kind, ml: Number(state.ml) })
    else if (kind === 'sleep') onSave({ kind, bedTime: state.bedTime, wakeTime: state.wakeTime, quality: state.quality as 'tot' })
    else if (kind === 'habit') onSave({ kind, label: name, time: state.time })
    else onSave({ kind, name, minutes: Number(state.minutes), intensity: state.intensity as 'vua' })
  }
  const picker = (label: string) => <>
    <Chips label={label} value={state.choice} options={[...list, OTHER]} onChange={(choice) => set({ choice })} />
    {state.choice === OTHER && <input className="input field" aria-label="Tên việc" maxLength={80} placeholder="Tên việc" value={state.custom} onChange={(e) => set({ custom: e.target.value })} />}
  </>

  return (
    <Sheet title={TITLES[kind]} onClose={onClose}>
      <form onSubmit={submit}>
        {kind === 'meal' && <textarea className="input field" aria-label="Ghi chú món ăn" autoFocus rows={3} maxLength={500} value={state.note} placeholder="Ví dụ: 1 tô phở bò, ít bánh" onChange={(e) => set({ note: e.target.value })} />}
        {kind === 'water' && <Stepper label="Nước" unit="ml" value={state.ml} step={50} min={50} max={5000} start={250} onChange={(ml) => set({ ml })} />}
        {kind === 'sleep' && <>
          <div className="times">
            <TimeField label="Đi ngủ" value={state.bedTime} onChange={(bedTime) => set({ bedTime })} />
            <TimeField label="Thức dậy" value={state.wakeTime} onChange={(wakeTime) => set({ wakeTime })} />
          </div>
          {state.bedTime && state.wakeTime && <p className="muted" style={{ textAlign: 'center' }}>Ngủ được <strong>{sleepHours(state.bedTime, state.wakeTime)} giờ</strong></p>}
          <Segmented label="Chất lượng" value={state.quality} options={QUALITY_LABELS} onChange={(quality) => set({ quality })} />
        </>}
        {kind === 'exercise' && <>
          {picker('Hoạt động')}
          <Chips label="Số phút nhanh" value={state.minutes} options={[['15', '15 phút'], ['30', '30 phút'], ['45', '45 phút'], ['60', '60 phút']]} onChange={(minutes) => set({ minutes })} />
          <Stepper label="Thời gian" unit="phút" value={state.minutes} step={5} min={5} max={1000} start={30} onChange={(minutes) => set({ minutes })} />
          <Segmented label="Cường độ" value={state.intensity} options={INTENSITY_LABELS} onChange={(intensity) => set({ intensity })} />
        </>}
        {kind === 'habit' && <>
          {picker('Việc')}
          <div className="times"><TimeField label="Lúc" value={state.time} onChange={(time) => set({ time })} /></div>
        </>}
        <button className="btn primary block" disabled={!valid}>Lưu</button>
        {onDelete && <button type="button" className="btn danger block" onClick={onDelete}>Xóa mục này</button>}
      </form>
    </Sheet>
  )
}
