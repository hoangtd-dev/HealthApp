import { useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAsync, useUser } from '../app/hooks'
import { EntryForm, type FormKind } from '../components/EntryForm'
import { Photo } from '../components/Photo'
import { dayKey, formatDay } from '../domain/day'
import type { Entry, EntryData } from '../domain/types'
import { activityLine } from '../exchange/prompt'
import { addEntry, allEntries, deleteEntries, getDayMeta, setDayMeta, updateEntry } from '../storage/db'
import { compressImage } from '../storage/image'
import { loadResults } from '../storage/local'

export const MAX_PHOTOS = 12

export function Today() {
  const { user } = useUser()
  const uid = user!.id
  const navigate = useNavigate()
  const today = dayKey()
  const [day, setDay] = useState(today)
  const [form, setForm] = useState<{ kind: FormKind; entry?: Entry } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const { data, error: loadError } = useAsync(async () => {
    const all = await allEntries(uid)
    return {
      entries: all.filter((e) => e.day === day).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      pending: [...new Set(all.map((e) => e.day))].filter((d) => d !== today).sort(),
      loggedAll: (await getDayMeta(uid, day))?.loggedAllMeals ?? false,
    }
  }, [uid, day])

  const run = async (task: () => Promise<unknown>) => {
    setError('')
    try { await task() } catch (e) {
      setError((e as Error).name === 'QuotaExceededError' ? 'Bộ nhớ máy đã đầy, chưa lưu được.' : (e as Error).message)
    }
  }
  const entries = data?.entries ?? []
  const meals = entries.filter((e) => e.kind === 'meal')
  const others = entries.filter((e) => e.kind !== 'meal')
  const photoCount = meals.filter((e) => e.kind === 'meal' && e.photoId).length
  const water = others.reduce((s, e) => s + (e.kind === 'water' ? e.ml : 0), 0)
  const analyzed = loadResults(uid)[day]

  async function addPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBusy(true)
    await run(async () => addEntry(uid, day, { kind: 'meal', note: '' }, await compressImage(file)))
    setBusy(false)
  }
  const save = (d: EntryData) => run(async () => {
    if (form?.entry) await updateEntry({ ...form.entry, ...d } as Entry)
    else await addEntry(uid, day, d)
    setForm(null)
  })
  const remove = (id: string) => { if (confirm('Xóa mục này?')) void run(() => deleteEntries([id])) }
  const picker = (label: string, className: string, camera: boolean) => (
    <label className={`button block ${className}`}>
      {label}
      <input type="file" accept="image/*" capture={camera ? 'environment' : undefined} hidden
        disabled={busy || photoCount >= MAX_PHOTOS} onChange={addPhoto} />
    </label>
  )

  return (
    <>
      <h1>{formatDay(day)}</h1>
      {(data?.pending.length ?? 0) > 0 && (
        <div className="card warn">
          <div>Còn ngày chưa phân tích:</div>
          <div className="row">{data!.pending.map((d) => <button key={d} className="small" onClick={() => setDay(d)}>{formatDay(d)}</button>)}</div>
        </div>
      )}
      {day !== today && <button className="block" onClick={() => setDay(today)}>Về hôm nay</button>}
      {analyzed && <div className="card brand">Ngày này đã có kết quả. Mục mới sẽ được tính khi bạn xuất lại.</div>}

      {picker(busy ? 'Đang xử lý ảnh…' : '📷 Chụp ảnh món ăn', 'primary big', true)}
      <div className="row">
        <div className="grow">{picker('Chọn từ thư viện', '', false)}</div>
        <button className="block grow" style={{ width: 'auto' }} onClick={() => setForm({ kind: 'meal' })}>Ghi bằng chữ</button>
      </div>
      {photoCount >= MAX_PHOTOS && <p className="muted">Đã đủ {MAX_PHOTOS} ảnh cho một ngày.</p>}
      {(error || loadError) && <div className="card error">{error || loadError}</div>}
      {form && <EntryForm key={form.entry?.id ?? form.kind} kind={form.kind} initial={form.entry} onSave={save} onCancel={() => setForm(null)} />}

      {meals.map((m) => m.kind === 'meal' && (
        <div className="card" key={m.id}>
          {m.photoId && <Photo id={m.photoId} />}
          <textarea key={m.id + m.updatedAt} aria-label="Ghi chú món ăn" defaultValue={m.note} maxLength={500}
            placeholder="Ghi chú: món gì, ăn bao nhiêu?"
            onBlur={(e) => { if (e.target.value !== m.note) void run(() => updateEntry({ ...m, note: e.target.value })) }} />
          <button className="small danger" onClick={() => remove(m.id)}>Xóa</button>
        </div>
      ))}

      <div className="card">
        <h2>Ghi nhanh</h2>
        <p>Nước: <strong>{water} ml</strong></p>
        <div className="row">
          {[200, 300, 500].map((ml) => <button key={ml} className="grow" onClick={() => void run(() => addEntry(uid, day, { kind: 'water', ml }))}>+{ml}</button>)}
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <button className="grow" onClick={() => setForm({ kind: 'sleep' })}>😴 Ngủ</button>
          <button className="grow" onClick={() => setForm({ kind: 'exercise' })}>🚶 Vận động</button>
          <button className="grow" onClick={() => setForm({ kind: 'habit' })}>🚿 Việc khác</button>
        </div>
        {others.map((e) => (
          <div className="row" key={e.id} style={{ marginTop: 8 }}>
            <span className="grow">{activityLine(e)}</span>
            <button className="small" onClick={() => setForm({ kind: e.kind, entry: e })}>Sửa</button>
            <button className="small danger" aria-label="Xóa" onClick={() => remove(e.id)}>✕</button>
          </div>
        ))}
      </div>

      <label className="check card">
        <input type="checkbox" checked={data?.loggedAll ?? false}
          onChange={(e) => void run(() => setDayMeta({ userId: uid, day, loggedAllMeals: e.target.checked }))} />
        Tôi đã ghi đủ các bữa trong ngày
      </label>
      <button className="primary block big" disabled={!entries.length || busy} onClick={() => navigate(`/export/${day}`)}>
        Phân tích {day === today ? 'hôm nay' : 'ngày này'}
      </button>
    </>
  )
}
