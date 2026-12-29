import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAsync, useUser } from '../app/hooks'
import { PhotoButton } from '../components/capture'
import { EntryForm, type FormKind } from '../components/EntryForm'
import { Icon, type IconName } from '../components/Icon'
import { Intake } from '../components/Intake'
import { Photo } from '../components/Photo'
import { ask, Banner, Switch } from '../components/ui'
import { dayKey, entryTime, formatDay, parseDay, sleepHours } from '../domain/day'
import { lastDays } from '../domain/weekly'
import { INTENSITY_LABELS, QUALITY_LABELS } from '../domain/labels'
import type { Entry, EntryData } from '../domain/types'
import { addEntry, allEntries, deleteEntries, getDayMeta, setDayMeta, updateEntry } from '../storage/db'
import { loadChecks, loadProfile, loadResults } from '../storage/local'

const ICONS: Record<FormKind, IconName> = { meal: 'pen', water: 'drop', sleep: 'moon', exercise: 'run', habit: 'clock' }

function describe(e: Entry): [string, string] {
  switch (e.kind) {
    case 'water': return [`${e.ml} ml nước`, entryTime(e)]
    case 'sleep': return [`Ngủ ${sleepHours(e.bedTime, e.wakeTime)} giờ`, `${e.bedTime} – ${e.wakeTime}${e.quality ? `, ${QUALITY_LABELS[e.quality].toLowerCase()}` : ''}`]
    case 'exercise': return [e.name, `${entryTime(e)} · ${e.minutes} phút, ${INTENSITY_LABELS[e.intensity].toLowerCase()}`]
    case 'habit': return [e.label, entryTime(e)]
    default: return [e.note, '']
  }
}

export function Today() {
  const { user } = useUser()
  const uid = user!.id
  const navigate = useNavigate()
  const captured = (useLocation().state as { captured?: number } | null)?.captured
  const today = dayKey()
  const [day, setDay] = useState(today)
  const [form, setForm] = useState<{ kind: FormKind; entry?: Entry; preset?: string } | null>(null)
  const [error, setError] = useState('')
  useEffect(() => { if (captured) setDay(dayKey()) }, [captured])

  const { data, error: loadError } = useAsync(async () => {
    const all = await allEntries(uid)
    return {
      entries: all.filter((e) => e.day === day).sort((a, b) => entryTime(a).localeCompare(entryTime(b))),
      pending: [...new Set(all.map((e) => e.day))],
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
  const water = others.reduce((s, e) => s + (e.kind === 'water' ? e.ml : 0), 0)
  const analyzed = loadResults(uid)[day]
  const check = loadChecks(uid)[day]
  const unchecked = check ? meals.filter((m) => !check.analysis.meals.some((x) => x.entryId === m.id)).length : 0

  const save = (d: EntryData, when: { day: string; at?: string }) => run(async () => {
    if (form?.entry) await updateEntry({ ...form.entry, ...d, ...when } as Entry)
    else await addEntry(uid, when.day, d, undefined, when.at)
    setForm(null)
    setDay(when.day) // nhảy tới ngày vừa ghi để thấy mục đó
  })
  async function remove(id: string) {
    setForm(null)
    if (await ask({ title: 'Xóa mục này?', ok: 'Xóa', danger: true })) await run(() => deleteEntries([id]))
  }
  const tile = (kind: FormKind, icon: IconName, label: string, preset?: string) => (
    <button className="tile" onClick={() => setForm({ kind, preset })}><span className="badge"><Icon name={icon} /></span>{label}</button>
  )

  return (
    <>
      <h1>{formatDay(day)}</h1>
      <p className="muted">{parseDay(day).toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      <div className="chips scroll" role="group" aria-label="Chọn ngày">
        {[...new Set([...lastDays(today).reverse(), ...(data?.pending ?? []).slice().sort().reverse()])].map((d) => (
          <button key={d} className="chip" aria-current={day === d} onClick={() => setDay(d)}>
            {formatDay(d)}{data?.pending.includes(d) && d !== today && <span className="dot" aria-label="chưa phân tích" />}
          </button>
        ))}
      </div>
      {analyzed && <Banner>Ngày này đã có kết quả. Mục mới sẽ được tính khi bạn phân tích lại.</Banner>}
      {(error || loadError) && <Banner tone="error">{error || loadError}</Banner>}

      {meals.map((m) => m.kind === 'meal' && (
        <div className={`card meal${m.photoId ? '' : ' no-photo'}`} key={m.id}>
          {m.photoId && <Photo id={m.photoId} />}
          <button className="time-btn" aria-label={`Đổi ngày giờ, đang là ${entryTime(m)}`} onClick={() => setForm({ kind: 'meal', entry: m })}>
            <Icon name="clock" size={15} />{entryTime(m)}
          </button>
          <div className="meal-note">
            <textarea className="input" rows={1} key={m.id + m.updatedAt} aria-label="Ghi chú món ăn" defaultValue={m.note} maxLength={500}
              placeholder="Món gì, ăn bao nhiêu?"
              onBlur={(e) => { if (e.target.value !== m.note) void run(() => updateEntry({ ...m, note: e.target.value })) }} />
            <button className="icon-btn" aria-label="Xóa món" onClick={() => void remove(m.id)}><Icon name="trash" /></button>
          </div>
        </div>
      ))}
      {data && !meals.length && (
        <PhotoButton userId={uid} day={() => day} camera className="card hero-camera" label="Chụp ảnh bữa ăn">
          <span className="badge"><Icon name="camera" size={36} /></span>
          <strong>Chụp bữa ăn đầu tiên</strong>
          <span className="muted">Chạm để mở máy ảnh</span>
        </PhotoButton>
      )}
      <div className="row2">
        <PhotoButton userId={uid} day={() => day} camera={false} className="btn soft" label="Chọn ảnh từ thư viện">
          <Icon name="image" />Thư viện
        </PhotoButton>
        <button className="btn soft" onClick={() => setForm({ kind: 'meal' })}><Icon name="pen" />Ghi chữ</button>
      </div>

      {check && (
        <>
          <h3>Tính đến {new Date(check.analyzedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}{unchecked > 0 ? ` · ${unchecked} món mới chưa tính` : ''}</h3>
          <Intake result={check} profile={loadProfile(uid)!} />
          {check.analysis.suggestions.length > 0 && (
            <div className="card">
              <div className="card-head"><h2>Cho phần còn lại của ngày</h2></div>
              {check.analysis.suggestions.map((s, i) => <p key={i}><strong>{s.title}</strong><br />{s.detail}</p>)}
            </div>
          )}
        </>
      )}
      {meals.length > 0 && (
        <button className="btn block" onClick={() => navigate(`/export/${day}?quick=1`)}>
          <Icon name="alert" />{check ? 'Kiểm tra lại lượng đã nạp' : 'Kiểm tra lượng đã nạp'}
        </button>
      )}

      <div className="card">
        <div className="card-head">
          <span className="badge water"><Icon name="drop" /></span>
          <h2>Nước</h2>
          <span className="total">{water} <small>ml</small></span>
        </div>
        <div className="quick">
          {[200, 300, 500].map((ml) => <button key={ml} onClick={() => void run(() => addEntry(uid, day, { kind: 'water', ml }))}>+{ml}</button>)}
        </div>
      </div>

      <div className="tiles">
        {tile('sleep', 'moon', 'Giấc ngủ')}
        {tile('exercise', 'run', 'Vận động')}
        {tile('habit', 'shower', 'Tắm, khác', 'Tắm')}
      </div>

      {others.length > 0 && (
        <>
          <h3>Đã ghi</h3>
          <div className="list">
            {others.map((e) => {
              const [title, sub] = describe(e)
              return (
                <button className="item" key={e.id} onClick={() => setForm({ kind: e.kind, entry: e })}>
                  <span className={`badge${e.kind === 'water' ? ' water' : ''}`}><Icon name={ICONS[e.kind]} /></span>
                  <span className="grow"><strong>{title}</strong><small>{sub}</small></span>
                  <Icon name="chevron" size={18} />
                </button>
              )
            })}
          </div>
        </>
      )}

      <div className="card">
        <Switch label="Đã ghi đủ các bữa" hint="Bật khi không còn bữa nào nữa" checked={data?.loggedAll ?? false}
          onChange={(v) => void run(() => setDayMeta({ userId: uid, day, loggedAllMeals: v }))} />
      </div>

      {entries.length > 0 && (
        <div className="cta">
          <button className="btn primary" onClick={() => navigate(`/export/${day}`)}>
            <Icon name="spark" />Phân tích {day === today ? 'hôm nay' : 'ngày này'}
          </button>
        </div>
      )}
      {form && <EntryForm key={form.entry?.id ?? form.kind} kind={form.kind} initial={form.entry} preset={form.preset} day={form.entry?.day ?? day}
        onSave={save} onDelete={form.entry ? () => void remove(form.entry!.id) : undefined} onClose={() => setForm(null)} />}
    </>
  )
}
