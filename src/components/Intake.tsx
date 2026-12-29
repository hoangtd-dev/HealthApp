import { alcoholWarning, assess, TIPS } from '../domain/limits'
import type { DayResult, Profile } from '../domain/types'
import { Icon } from './Icon'
import { Banner } from './ui'

const STATUS = { over: 'Vượt mức', near: 'Gần mức', ok: 'Trong mức' }

/** Cảnh báo lượng ăn vào so với mức tham khảo. */
export function Intake({ result, profile }: { result: DayResult; profile: Profile }) {
  const list = assess(result.analysis, profile)
  const alcohol = alcoholWarning(result.foodGroups, profile)
  const over = list.filter((a) => a.status === 'over')
  return (
    <>
      {over.length > 0 && <Banner tone="error"><strong>Cảnh báo, vượt mức:</strong> {over.map((a) => a.label).join(', ')}</Banner>}
      {alcohol && <Banner tone="error">{alcohol}</Banner>}
      {list.length > 0 && (
        <div className="card">
          <div className="card-head"><h2>Lượng đã nạp (ước tính)</h2></div>
          {list.map((a) => {
            const top = Math.max(a.limit, a.range.max) * 1.1
            return (
              <div className={`meter ${a.status}`} key={a.key}>
                <div className="meter-head">
                  <strong>{a.label}</strong>
                  <span className="meter-status">{a.status !== 'ok' && <Icon name="alert" size={15} />}{STATUS[a.status]}</span>
                </div>
                <div className="meter-track" aria-hidden="true">
                  <span className="meter-fill" style={{ width: `${((a.range.min + a.range.max) / 2 / top) * 100}%` }} />
                  <span className="meter-limit" style={{ left: `${(a.limit / top) * 100}%` }} />
                </div>
                <div className="muted">{a.range.min}–{a.range.max} {a.unit} · mức tối đa {a.limit} {a.unit} ({a.why})</div>
                {a.status !== 'ok' && a.sources.length > 0 && <div className="muted">Chủ yếu từ: {a.sources.join(', ')}</div>}
                {a.status === 'over' && <div className="meter-tip">Lần sau: {TIPS[a.key]}</div>}
              </div>
            )
          })}
          <p className="muted">Đây là lượng ăn uống ước tính từ ảnh và ghi chú, <strong>không phải chỉ số trong cơ thể</strong>. Muốn biết đường huyết, mỡ máu… cần xét nghiệm.</p>
        </div>
      )}
    </>
  )
}
