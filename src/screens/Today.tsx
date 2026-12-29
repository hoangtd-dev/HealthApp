import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAsync, useUser } from '../app/hooks'
import { PhotoButton, PhotoChooser } from '../components/capture'
import { EntryForm, type FormKind } from '../components/EntryForm'
import { Icon, type IconName } from '../components/Icon'
import { Photo } from '../components/Photo'
import { Summary } from '../components/Summary'
import { ask, Banner, Switch } from '../components/ui'
import { dayKey, entryTime, formatDay, parseDay, sleepHours } from '../domain/day'
import { INTENSITY_LABELS, QUALITY_LABELS } from '../domain/labels'
import { latestByDay } from '../domain/latest'
import type { DayKey, Entry, EntryData } from '../domain/types'
import { lastDays } from '../domain/weekly'
import { addEntry, allEntries, deleteEntries, getDayMeta, setDayMeta, updateEntry } from '../storage/db'
import { loadChecks, loadResults } from '../storage/local'

const ICONS: Record<FormKind, IconName> = { meal: 'pen', water: 'drop', sleep: 'moon', exercise: 'run', habit: 'clock' }
const isIntake = (e: Entry) => e.kind === 'meal' || e.kind === 'water'

function describe(e: Entry): [string, string] {
  switch (e.kind) {
    case 'water': return [`${e.ml} ml nước`, '']
    case 'sleep': return [`Ngủ ${sleepHours(e.bedTime, e.wakeTime)} giờ`, `${e.bedTime} – ${e.wakeTime}${e.quality ? `, ${QUALITY_LABELS[e.quality].toLowerCase()}` : ''}`]
    case 'exercise': return [e.name, `${e.minutes} phút, ${INTENSITY_LABELS[e.intensity].toLowerCase()}`]
    case 'habit': return [e.label, '']
    default: return [e.note, '']
  }
}

export function Today() {
  const { user, profile } = useUser()
  const uid = user!.id
  const navigate = useNavigate()
  const captured = (useLocation().state as { captured?: number } | null)?.captured
  const today = dayKey()
  const [day, setDay] = useState(today)
  const [form, setForm] = useState<{ kind: FormKind; entry?: Entry; preset?: string } | null>(null)
  const [error, setError] = useState('')
  const [jump, setJump] = useState(captured ?? 0)
  useEffect(() => { if (captured) { setDay(dayKey()); setJump(captured) } }, [captured])

  const { data, error: loadError } = useAsync(async () => {
    const all = await allEntries(uid)
    return {
      entries: all.filter((e) => e.day === day).sort((a, b) => entryTime(a).localeCompare(entryTime(b)) || a.createdAt.localeCompare(b.createdAt)),
      pending: [...new Set(all.map((e) => e.day))],
      loggedAll: (await getDayMeta(uid, day))?.loggedAllMeals ?? false,
    }
  }, [uid, day])

  // Mục mới nằm ở cuối, nên cuộn tới ảnh vừa chụp.
  useEffect(() => {
    if (!jump || !data) return
    const newest = data.entries.filter((e) => e.kind === 'meal').sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
    const el = newest && document.getElementById(`e-${newest.id}`)
    if (!el || Date.parse(newest.createdAt) < jump - 15000) return
    el.scrollIntoView({ block: 'center', behavior: 'smooth' })
    el.classList.add('flash')
    setJump(0)
  }, [jump, data])

  const run = async (task: () => Promise<unknown>) => {
    setError('')
    try { await task() } catch (e) {
      setError((e as Error).name === 'QuotaExceededError' ? 'Bộ nhớ máy đã đầy, chưa lưu được.' : (e as Error).message)
    }
  }
  const entries = data?.entries ?? []
  const intake = entries.filter(isIntake)
  const activities = entries.filter((e) => !isIntake(e))
  const meals = entries.filter((e) => e.kind === 'meal')
  const water = entries.reduce((s, e) => s + (e.kind === 'water' ? e.ml : 0), 0)
  const results = loadResults(uid)
  const shown = latestByDay(results, loadChecks(uid))[day]
  const totalWater = water + (results[day]?.totals.waterMl ?? 0)
  const fresh = shown ? meals.filter((m) => !shown.analysis.meals.some((x) => x.entryId === m.id)).length : 0
  // Hôm nay mà chưa ăn xong thì chỉ phân tích tạm, giữ lại ảnh.
  const partial = day === today && !(data?.loggedAll ?? false)

  const save = (d: EntryData, when: { day: string; at?: string }) => run(async () => {
    if (form?.entry) await updateEntry({ ...form.entry, ...d, ...when } as Entry)
    else await addEntry(uid, when.day, d, undefined, when.at)
    setForm(null)
    setDay(when.day)
  })
  async function remove(id: string) {
    setForm(null)
    if (await ask({ title: 'Xóa mục này?', ok: 'Xóa', danger: true })) await run(() => deleteEntries([id]))
  }
  const action = (icon: IconName, label: string, onClick: () => void) => (
    <button className="action" onClick={onClick}><span className="badge"><Icon name={icon} /></span>{label}</button>
  )
  const row = (e: Entry) => {
    const [title, sub] = describe(e)
    return (
      <button className="item" key={e.id} onClick={() => setForm({ kind: e.kind, entry: e })}>
        <span className="when">{entryTime(e)}</span>
        <span className={`badge${e.kind === 'water' ? ' water' : ''}`}><Icon name={ICONS[e.kind]} /></span>
        <span className="grow"><strong>{title}</strong>{sub && <small>{sub}</small>}</span>
        <Icon name="chevron" size={18} />
      </button>
    )
  }
  const older = (data?.pending ?? []).filter((d) => d < lastDays(today)[0]).sort()
  const dayButton = (d: DayKey) => (
    <button key={d} aria-current={day === d} aria-label={formatDay(d)} onClick={() => setDay(d)}>
      <small>{d === today ? 'Nay' : parseDay(d).toLocaleDateString('vi-VN', { weekday: 'short' }).replace('Thứ ', 'T').replace('Th ', 'T')}</small>
      <strong>{parseDay(d).getDate()}</strong>
      <span className={data?.pending.includes(d) && d !== today ? 'dot' : 'dot off'} />
    </button>
  )

  return (
    <>
      <h1>{formatDay(day)}</h1>
      <p className="muted">{parseDay(day).toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      <div className="week" role="group" aria-label="Chọn ngày">{lastDays(today).map(dayButton)}</div>
      {older.length > 0 && (
        <div className="chips scroll">
          {older.map((d) => <button key={d} className="chip" aria-current={day === d} onClick={() => setDay(d)}>{formatDay(d)} chưa phân tích</button>)}
        </div>
      )}
      {(error || loadError) && <Banner tone="error">{error || loadError}</Banner>}

      <section className="card summary" aria-label="Phân tích trong ngày">
        {shown ? <Summary result={shown} profile={profile!} fresh={fresh} /> : (
          <div className="summary-empty">
            <strong>{meals.length ? `${meals.length} món đã ghi` : 'Chưa ghi món nào'}</strong>
            <p className="muted">Phân tích để biết đường, muối, chất béo, caffeine đã nạp.</p>
          </div>
        )}
        {entries.length > 0 && (
          <>
            <button className="btn primary block" onClick={() => navigate(`/export/${day}${partial ? '?quick=1' : ''}`)}>
              <Icon name="spark" />{partial ? (shown ? 'Phân tích lại' : 'Phân tích') : 'Chốt ngày và phân tích'}
            </button>
            {day === today && (
              <Switch label="Hôm nay đã ăn xong" checked={data?.loggedAll ?? false}
                hint={data?.loggedAll ? 'Lưu kết quả xong sẽ xóa ảnh' : 'Chưa bật: phân tích tạm, giữ ảnh'}
                onChange={(v) => void run(() => setDayMeta({ userId: uid, day, loggedAllMeals: v }))} />
            )}
            {day !== today && (
              <Switch label="Đã ghi đủ các bữa" checked={data?.loggedAll ?? false}
                onChange={(v) => void run(() => setDayMeta({ userId: uid, day, loggedAllMeals: v }))} />
            )}
          </>
        )}
      </section>

      <h3>Thêm nhanh</h3>
      <div className="actions">
        <PhotoButton userId={uid} day={() => day} camera={false} className="action" label="Chọn ảnh từ thư viện" onDone={() => setJump(Date.now())}>
          <span className="badge"><Icon name="image" /></span>Thư viện
        </PhotoButton>
        {action('pen', 'Ghi chữ', () => setForm({ kind: 'meal' }))}
        {action('moon', 'Ngủ', () => setForm({ kind: 'sleep' }))}
        {action('run', 'Vận động', () => setForm({ kind: 'exercise' }))}
        {action('shower', 'Khác', () => setForm({ kind: 'habit', preset: 'Tắm' }))}
      </div>
      <div className="water-add">
        <span className="water-add-total"><Icon name="drop" size={20} /><strong>{totalWater}</strong> ml</span>
        {[200, 300, 500].map((ml) => <button key={ml} onClick={() => void run(() => addEntry(uid, day, { kind: 'water', ml }))}>+{ml}</button>)}
      </div>

      {activities.length > 0 && <><h3>Hoạt động</h3><div className="list">{activities.map(row)}</div></>}

      <h3>Đã ăn uống</h3>
      {data && !intake.length && (
        <PhotoChooser userId={uid} day={() => day} className="card hero-camera" label="Thêm ảnh bữa ăn" onDone={() => setJump(Date.now())}>
          <span className="badge"><Icon name="camera" size={36} /></span>
          <strong>{shown ? 'Chụp thêm món' : 'Chụp bữa ăn đầu tiên'}</strong>
          <span className="muted">Chụp mới hoặc chọn từ thư viện</span>
        </PhotoChooser>
      )}
      {intake.length > 0 && (
        <div className="list">
          {intake.map((e) => (e.kind !== 'meal' ? row(e) : (
            <div className="item meal-row" id={`e-${e.id}`} key={e.id}>
              <span className="when">{entryTime(e)}</span>
              <button className="thumb-btn" aria-label={`Sửa món lúc ${entryTime(e)}`} onClick={() => setForm({ kind: 'meal', entry: e })}>
                {e.photoId ? <Photo id={e.photoId} /> : <span className="badge"><Icon name="pen" /></span>}
              </button>
              <textarea className="input grow" rows={1} key={e.id + e.updatedAt} aria-label="Ghi chú món ăn" defaultValue={e.note} maxLength={500}
                placeholder="Món gì, bao nhiêu?"
                onBlur={(ev) => { if (ev.target.value !== e.note) void run(() => updateEntry({ ...e, note: ev.target.value })) }} />
              <button className="icon-btn" aria-label="Xóa món" onClick={() => void remove(e.id)}><Icon name="trash" size={20} /></button>
            </div>
          )))}
        </div>
      )}

      {form && <EntryForm key={form.entry?.id ?? form.kind} kind={form.kind} initial={form.entry} preset={form.preset} day={form.entry?.day ?? day}
        onSave={save} onDelete={form.entry ? () => void remove(form.entry!.id) : undefined} onClose={() => setForm(null)} />}
    </>
  )
}
