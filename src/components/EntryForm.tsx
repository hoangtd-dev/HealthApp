import { useState, type FormEvent } from 'react'
import { dayKey, entryTime, formatDay, sleepHours, timeNow } from '../domain/day'
import { lastDays } from '../domain/weekly'
import { INTENSITY_LABELS, QUALITY_LABELS } from '../domain/labels'
import type { DayKey, Entry, EntryData } from '../domain/types'
import { Photo } from './Photo'
import { Chips, Segmented, Sheet, Stepper, TimeField } from './ui'

export type FormKind = Entry['kind']
const TITLES: Record<FormKind, string> = { meal: 'Món ăn / đồ uống', water: 'Lượng nước', sleep: 'Giấc ngủ', exercise: 'Vận động', habit: 'Việc trong ngày' }
const EXERCISES = ['Đi bộ', 'Chạy bộ', 'Đạp xe', 'Bơi', 'Yoga', 'Tập gym', 'Làm việc nhà']
const HABITS = ['Tắm', 'Đánh răng', 'Uống thuốc', 'Thiền', 'Đọc sách']
const OTHER = 'Khác'

export function EntryForm({ kind, initial, preset, day: initialDay, onSave, onDelete, onClose }: {
  kind: FormKind; initial?: Entry; preset?: string; day: DayKey
  onSave: (d: EntryData, when: { day: DayKey; at?: string }) => void; onDelete?: () => void; onClose: () => void
}) {
  const v = (initial ?? {}) as Partial<Record<string, string | number>>
  const list = kind === 'habit' ? HABITS : EXERCISES
  const firstName = String((kind === 'habit' ? v.label : v.name) ?? preset ?? list[0])
  const [state, setState] = useState({
    note: String(v.note ?? ''), ml: String(v.ml ?? 250), bedTime: String(v.bedTime ?? '22:30'), wakeTime: String(v.wakeTime ?? '06:30'),
    quality: String(v.quality ?? 'thuong'), choice: list.includes(firstName) ? firstName : OTHER,
    custom: list.includes(firstName) ? '' : firstName, minutes: String(v.minutes ?? 30),
    intensity: String(v.intensity ?? 'vua'), time: initial ? entryTime(initial) : timeNow(),
  })
  const [day, setDay] = useState(initialDay)
  const [timeTouched, setTimeTouched] = useState(false)
  const recent = lastDays(dayKey()).reverse()
  const days = recent.includes(initialDay) ? recent : [...recent, initialDay]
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
    // Giữ nguyên giờ tự động nếu người dùng không đụng vào.
    const when = { day, at: kind !== 'sleep' && (timeTouched || initial?.at) ? state.time : undefined }
    if (kind === 'meal') onSave({ kind, note: state.note.trim(), photoId: initial?.kind === 'meal' ? initial.photoId : undefined }, when)
    else if (kind === 'water') onSave({ kind, ml: Number(state.ml) }, when)
    else if (kind === 'sleep') onSave({ kind, bedTime: state.bedTime, wakeTime: state.wakeTime, quality: state.quality as 'tot' }, when)
    else if (kind === 'habit') onSave({ kind, label: name, time: state.time }, when)
    else onSave({ kind, name, minutes: Number(state.minutes), intensity: state.intensity as 'vua' }, when)
  }
  const picker = (label: string) => <>
    <Chips label={label} value={state.choice} options={[...list, OTHER]} onChange={(choice) => set({ choice })} />
    {state.choice === OTHER && <input className="input field" aria-label="Tên việc" maxLength={80} placeholder="Tên việc" value={state.custom} onChange={(e) => set({ custom: e.target.value })} />}
  </>

  return (
    <Sheet title={TITLES[kind]} onClose={onClose}>
      <form onSubmit={submit}>
        {initial?.kind === 'meal' && initial.photoId && <div className="sheet-photo"><Photo id={initial.photoId} /></div>}
        {kind === 'meal' && <textarea className="input field" aria-label="Ghi chú món ăn" autoFocus={!hasPhoto} rows={3} maxLength={500} value={state.note} placeholder="Ví dụ: 1 tô phở bò, ít bánh" onChange={(e) => set({ note: e.target.value })} />}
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
        </>}
        <span className="field-label">{kind === 'sleep' ? 'Thức dậy vào ngày' : 'Diễn ra lúc'}</span>
        <div className="chips scroll" role="radiogroup" aria-label="Ngày">
          {days.map((d) => <button type="button" role="radio" aria-checked={d === day} className="chip" key={d} onClick={() => setDay(d)}>{formatDay(d)}</button>)}
        </div>
        {kind !== 'sleep' && <div className="times"><TimeField label="Giờ" value={state.time} onChange={(time) => { setTimeTouched(true); set({ time }) }} /></div>}
        <button className="btn primary block" disabled={!valid}>Lưu</button>
        {onDelete && <button type="button" className="btn danger block" onClick={onDelete}>Xóa mục này</button>}
      </form>
    </Sheet>
  )
}
