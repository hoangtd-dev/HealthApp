import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useUser } from '../app/hooks'
import { Icon } from '../components/Icon'
import { Banner, Empty, Segmented } from '../components/ui'
import { dayKey, formatDay, parseDay } from '../domain/day'
import { FOOD_LABELS } from '../domain/labels'
import { weeklyExcess } from '../domain/limits'
import type { DayResult } from '../domain/types'
import { lastDays, weeklyReminders } from '../domain/weekly'
import { loadResults } from '../storage/local'

const shortDay = (d: string) => `${parseDay(d).getDate()}/${parseDay(d).getMonth() + 1}`

/** Một chuỗi số liệu; chạm vào cột để xem giá trị của ngày đó. */
function Chart({ title, unit, tone = '', days, value }: {
  title: string; unit: string; tone?: string; days: string[]; value: (day: string) => number | null
}) {
  const values = days.map(value)
  const max = Math.max(1, ...values.map((v) => v ?? 0))
  const latest = values.reduce<number>((last, v, i) => (v === null ? last : i), days.length - 1)
  const [picked, setPicked] = useState<number>()
  const on = picked ?? latest
  return (
    <div className="card">
      <h2>{title}</h2>
      <div className="chart-value">
        <span className="total">{values[on] ?? '–'} <small>{unit} · {formatDay(days[on])}</small></span>
      </div>
      <div className={`bars ${tone}`}>
        {days.map((d, i) => (
          <button key={d} aria-pressed={i === on} aria-label={`${shortDay(d)}: ${values[i] ?? 'chưa có'} ${unit}`} onClick={() => setPicked(i)}>
            <span className="bar" style={{ height: values[i] ? `${Math.max(3, (values[i]! / max) * 100)}%` : 0 }} />
          </button>
        ))}
      </div>
      <div className="axis" aria-hidden="true">{days.map((d, i) => <span key={d} className={i === on ? 'on' : ''}>{shortDay(d)}</span>)}</div>
    </div>
  )
}

export function History() {
  const { user, profile } = useUser()
  const [tab, setTab] = useState<'tong' | 'bieudo'>('tong')
  const [metric, setMetric] = useState<'kcal' | 'water' | 'sleep' | 'move'>('kcal')
  const results = loadResults(user!.id)
  const days = lastDays(dayKey())
  const have = days.map((d) => results[d]).filter((r): r is DayResult => !!r)
  const excess = weeklyExcess(have, profile!)
  const { completeDays, reminders } = weeklyReminders(results, dayKey(), profile!)
  const counts = Object.entries(FOOD_LABELS).map(([g, label]) => ({ label, n: have.filter((r) => r.foodGroups.includes(g as never)).length }))

  if (!have.length) {
    return <Empty icon="chart" title="Chưa có dữ liệu 7 ngày"><p className="muted">Biểu đồ xuất hiện sau lần phân tích đầu tiên.</p></Empty>
  }
  const kcal = (d: string) => (results[d] ? Math.round((results[d].analysis.estimate.kcal.min + results[d].analysis.estimate.kcal.max) / 2) : null)
  const charts = {
    kcal: { title: 'Năng lượng ước tính', unit: 'kcal', tone: '', value: kcal },
    water: { title: 'Nước', unit: 'ml', tone: 'water', value: (d: string) => results[d]?.totals.waterMl ?? null },
    sleep: { title: 'Giấc ngủ', unit: 'giờ', tone: '', value: (d: string) => results[d]?.totals.sleepHours ?? null },
    move: { title: 'Vận động', unit: 'phút', tone: '', value: (d: string) => results[d]?.totals.exerciseMin ?? null },
  }
  return (
    <>
      <h1>7 ngày qua</h1>
      <Segmented label="Phần xem" value={tab} options={{ tong: 'Tổng quan', bieudo: 'Biểu đồ' }} onChange={setTab} />

      {tab === 'bieudo' && <>
        <Segmented label="Chỉ số" value={metric} options={{ kcal: 'Calo', water: 'Nước', sleep: 'Ngủ', move: 'Vận động' }} onChange={setMetric} />
        <Chart key={metric} days={days} {...charts[metric]} />
      </>}

      {tab === 'tong' && <>
        {excess.length > 0 && (
          <div className="card">
            <div className="card-head"><span className="badge warn"><Icon name="alert" /></span><h2>Nên hạn chế</h2></div>
            {excess.map((e) => (
              <p key={e.key}>
                <strong>{e.label}</strong>: vượt mức {e.days} ngày<br />
                {e.sources.length > 0 && <span className="muted">Thường từ: {e.sources.join(', ')}<br /></span>}
                {e.tip}
              </p>
            ))}
          </div>
        )}
        {reminders.map((r) => <Banner tone="warn" key={r}>{r}</Banner>)}
        <div className="card">
          <div className="card-head"><h2>Nhóm thực phẩm (số ngày)</h2></div>
          {counts.map((c) => <span className={`pill${c.n ? '' : ' off'}`} key={c.label}>{c.label} {c.n}</span>)}
          {completeDays < 5 && <p className="muted">Cần ít nhất 5 ngày ghi đủ để nhắc nhóm còn thiếu (hiện có {completeDays}).</p>}
        </div>
        <h3>Từng ngày</h3>
        <div className="list">
          {[...have].reverse().map((r) => (
            <Link className="item" key={r.day} to={`/result/${r.day}`}>
              <span className="grow"><strong>{formatDay(r.day)}</strong>
                <small>{r.analysis.estimate.kcal.min}–{r.analysis.estimate.kcal.max} kcal{r.completeness === 'chua_du' ? ' · chưa đủ' : ''}</small></span>
              <Icon name="chevron" size={18} />
            </Link>
          ))}
        </div>
      </>}
    </>
  )
}
