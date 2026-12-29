import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Shown } from '../domain/latest'
import { alcoholWarning, assess } from '../domain/limits'
import type { Profile } from '../domain/types'
import { Icon } from './Icon'
import { Intake } from './Intake'
import { Sheet } from './ui'

const WORD = { over: 'Vượt', near: 'Gần mức', ok: 'Ổn' }

/** Tóm tắt lượng đã nạp: nhìn một lần là biết chất nào vượt. */
export function Summary({ result, profile, fresh }: { result: Shown; profile: Profile; fresh: number }) {
  const [open, setOpen] = useState(false)
  const list = assess(result.analysis, profile)
  const alcohol = alcoholWarning(result.foodGroups, profile)
  const kcal = result.analysis.estimate.kcal
  const time = new Date(result.analyzedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  return (
    <>
      <div className="summary-head">
        <span className="total">{kcal.min}–{kcal.max} <small>kcal</small></span>
        <span className="muted">tính lúc {time}</span>
      </div>
      {fresh > 0 && <p className="stale">{fresh} món mới chưa được tính</p>}
      {alcohol && <p className="stale bad">{alcohol}</p>}
      {list.length > 0 ? (
        <button className="gauges" onClick={() => setOpen(true)} aria-label="Xem chi tiết lượng đã nạp">
          {list.map((a) => (
            <span className={`gauge ${a.status}`} key={a.key}>
              <strong>{Math.round(((a.range.min + a.range.max) / 2 / a.limit) * 100)}%</strong>
              <span>{a.label.replace(' (natri)', '')}</span>
              <small>{a.status !== 'ok' && <Icon name="alert" size={12} />}{WORD[a.status]}</small>
            </span>
          ))}
        </button>
      ) : null}
      <Link className="summary-link" to={`/result/${result.day}`}>Xem đánh giá và gợi ý<Icon name="chevron" size={16} /></Link>
      {open && (
        <Sheet title="Lượng đã nạp" onClose={() => setOpen(false)}>
          <Intake result={result} profile={profile} />
        </Sheet>
      )}
    </>
  )
}
