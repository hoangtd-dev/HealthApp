import { Link } from 'react-router-dom'
import { useUser } from '../app/hooks'
import { dayKey, formatDay, parseDay } from '../domain/day'
import { FOOD_LABELS } from '../domain/labels'
import type { DayResult } from '../domain/types'
import { lastDays, weeklyReminders } from '../domain/weekly'
import { loadResults } from '../storage/local'

function Chart({ title, days, value }: { title: string; days: string[]; value: (day: string) => number | null }) {
  const values = days.map(value)
  const max = Math.max(1, ...values.map((v) => v ?? 0))
  return (
    <div className="card">
      <h2>{title}</h2>
      <div className="bars">
        {days.map((d, i) => (
          <div key={d}>
            <span>{values[i] ?? '–'}</span>
            <div className="bar" style={{ height: `${((values[i] ?? 0) / max) * 75}%` }} />
            <span>{parseDay(d).getDate()}/{parseDay(d).getMonth() + 1}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function History() {
  const { user, profile } = useUser()
  const results = loadResults(user!.id)
  const days = lastDays(dayKey())
  const have = days.map((d) => results[d]).filter((r): r is DayResult => !!r)
  const { completeDays, reminders } = weeklyReminders(results, dayKey(), profile!)
  const counts = Object.entries(FOOD_LABELS).map(([g, label]) => ({ label, n: have.filter((r) => r.foodGroups.includes(g as never)).length }))
  return (
    <>
      <h1>7 ngày qua</h1>
      {!have.length && <div className="card">Chưa có ngày nào được phân tích.</div>}
      <Chart title="Năng lượng ước tính (kcal)" days={days} value={(d) => results[d] ? Math.round((results[d].analysis.estimate.kcal.min + results[d].analysis.estimate.kcal.max) / 2) : null} />
      <Chart title="Nước (ml)" days={days} value={(d) => results[d]?.totals.waterMl ?? null} />
      <Chart title="Ngủ (giờ)" days={days} value={(d) => results[d]?.totals.sleepHours ?? null} />
      <Chart title="Vận động (phút)" days={days} value={(d) => results[d]?.totals.exerciseMin ?? null} />
      <div className="card">
        <h2>Nhóm thực phẩm</h2>
        {counts.map((c) => <span className="tag" key={c.label}>{c.label}: {c.n} ngày</span>)}
        {reminders.length > 0 && <ul>{reminders.map((r) => <li key={r}>{r}</li>)}</ul>}
        {completeDays < 5 && <p className="muted">Cần ít nhất 5 ngày ghi đủ để nhắc nhóm còn thiếu (hiện có {completeDays}).</p>}
      </div>
      {[...have].reverse().map((r) => (
        <Link className="button block" key={r.day} to={`/result/${r.day}`}>{formatDay(r.day)}{r.completeness === 'chua_du' ? ' (chưa đủ)' : ''}</Link>
      ))}
    </>
  )
}
