import type { FormEvent } from 'react'
import { timeNow } from '../domain/day'
import { INTENSITY_LABELS, QUALITY_LABELS } from '../domain/labels'
import type { Entry, EntryData } from '../domain/types'

export type FormKind = Entry['kind']
const TITLES: Record<FormKind, string> = { meal: 'Món ăn / đồ uống', water: 'Nước', sleep: 'Giấc ngủ', exercise: 'Vận động', habit: 'Việc trong ngày' }

export function EntryForm({ kind, initial, onSave, onCancel }: {
  kind: FormKind; initial?: Entry; onSave: (d: EntryData) => void; onCancel: () => void
}) {
  const v = (initial ?? {}) as Partial<Record<string, string | number>>
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    if (kind === 'meal') onSave({ kind, note: f.note, photoId: initial?.kind === 'meal' ? initial.photoId : undefined })
    else if (kind === 'water') onSave({ kind, ml: Number(f.ml) })
    else if (kind === 'sleep') onSave({ kind, bedTime: f.bedTime, wakeTime: f.wakeTime, quality: f.quality as 'tot' })
    else if (kind === 'habit') onSave({ kind, label: f.label, time: f.time })
    else onSave({ kind, name: f.name, minutes: Number(f.minutes), intensity: f.intensity as 'vua' })
  }
  const select = (name: string, labels: Record<string, string>, value: string) => (
    <select name={name} defaultValue={value}>{Object.entries(labels).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
  )
  return (
    <form className="card brand" onSubmit={submit}>
      <h2>{TITLES[kind]}</h2>
      {kind === 'meal' && <label className="field">Ghi chú<textarea name="note" autoFocus required={!v.photoId} maxLength={500} defaultValue={v.note} placeholder="Ví dụ: 1 tô phở bò, ít bánh" /></label>}
      {kind === 'water' && <label className="field">Lượng nước (ml)<input name="ml" type="number" inputMode="numeric" min={1} max={5000} required defaultValue={v.ml ?? 250} /></label>}
      {kind === 'sleep' && <>
        <div className="row">
          <label className="field grow">Đi ngủ<input name="bedTime" type="time" required defaultValue={v.bedTime ?? '22:30'} /></label>
          <label className="field grow">Thức dậy<input name="wakeTime" type="time" required defaultValue={v.wakeTime ?? '06:30'} /></label>
        </div>
        <label className="field">Chất lượng{select('quality', QUALITY_LABELS, String(v.quality ?? 'thuong'))}</label>
      </>}
      {kind === 'exercise' && <>
        <label className="field">Hoạt động<input name="name" required maxLength={80} defaultValue={v.name ?? 'Đi bộ'} /></label>
        <div className="row">
          <label className="field grow">Số phút<input name="minutes" type="number" inputMode="numeric" min={1} max={1000} required defaultValue={v.minutes ?? 30} /></label>
          <label className="field grow">Cường độ{select('intensity', INTENSITY_LABELS, String(v.intensity ?? 'vua'))}</label>
        </div>
      </>}
      {kind === 'habit' && <div className="row">
        <label className="field grow">Việc<input name="label" required maxLength={80} defaultValue={v.label ?? 'Tắm'} /></label>
        <label className="field">Lúc<input name="time" type="time" required defaultValue={v.time ?? timeNow()} /></label>
      </div>}
      <div className="row">
        <button className="primary grow">Lưu</button>
        <button type="button" onClick={onCancel}>Hủy</button>
      </div>
    </form>
  )
}
