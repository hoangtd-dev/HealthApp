import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useUser } from '../app/hooks'
import { ResultView } from '../components/ResultView'
import { Banner, Empty } from '../components/ui'
import { formatDay, isWeekend, addDays, randomHex } from '../domain/day'
import type { RoutineItem } from '../domain/types'
import { latestByDay } from '../domain/latest'
import { loadChecks, loadProfile, loadResults, loadRoutine, saveRoutine } from '../storage/local'

export function ResultScreen() {
  const { user } = useUser()
  const results = latestByDay(loadResults(user!.id), loadChecks(user!.id))
  const days = Object.keys(results).sort().reverse()
  const day = useParams().day ?? days[0]
  const result = day ? results[day] : undefined
  const [message, setMessage] = useState('')

  if (!result) {
    return (
      <Empty icon="spark" title="Chưa có kết quả">
        <p className="muted">Ghi bữa ăn rồi bấm phân tích.</p>
        <Link className="btn primary block" to="/">Ghi bữa ăn</Link>
        <Link className="btn ghost block" to="/receive">Nhận kết quả</Link>
      </Empty>
    )
  }

  /** Cập nhật giờ của thói quen theo lịch gợi ý; chỉ đụng vào mục được đổi. */
  function apply() {
    const routine = loadRoutine(user!.id) ?? { items: [], note: '', updatedAt: '' }
    const kind = isWeekend(addDays(day, 1)) ? 'cuoi_tuan' : 'ngay_thuong'
    const items = [...routine.items]
    for (const change of result!.analysis.routine.filter((r) => r.changed)) {
      const i = items.findIndex((x) => x.label.toLowerCase() === change.activity.toLowerCase() && (x.days === 'hang_ngay' || x.days === kind))
      if (i >= 0) { if (!items[i].fixed) items[i] = { ...items[i], start: change.time, end: undefined } }
      else items.push({ id: randomHex(4), kind: 'khac', label: change.activity, start: change.time, days: kind, fixed: false } as RoutineItem)
    }
    saveRoutine(user!.id, { ...routine, items, updatedAt: new Date().toISOString() })
    setMessage('Đã áp dụng vào thói quen. Bạn có thể sửa lại trong Cài đặt.')
  }

  return (
    <>
      <h1>Kết quả</h1>
      <div className="chips scroll">
        {days.slice(0, 7).map((d) => <Link key={d} className="chip" to={`/result/${d}`} aria-current={d === day}>{formatDay(d)}</Link>)}
      </div>
      {result.partial && <Banner>Phân tích tạm trong ngày. Chốt ngày để lưu vào lịch sử 7 ngày.</Banner>}
      <ResultView key={day} result={result} profile={loadProfile(user!.id)!} quick={result.partial} />
      {!result.partial && result.analysis.routine.some((r) => r.changed) && <button className="btn primary block" onClick={apply}>Áp dụng lịch gợi ý</button>}
      {message && <Banner>{message}</Banner>}
    </>
  )
}
