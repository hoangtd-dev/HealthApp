import { CONFIDENCE_LABELS, FOOD_LABELS } from '../domain/labels'
import type { DayResult } from '../domain/types'
import { Icon } from './Icon'
import { Banner } from './ui'

export function ResultView({ result }: { result: DayResult }) {
  const a = result.analysis
  const macros: [string, { min: number; max: number }][] = [
    ['Đạm', a.estimate.proteinG], ['Tinh bột', a.estimate.carbG], ['Chất béo', a.estimate.fatG], ['Chất xơ', a.estimate.fiberG],
  ]
  return (
    <>
      {result.completeness === 'chua_du' && <Banner tone="warn">Ngày này ghi chưa đầy đủ, nên app không kết luận thiếu chất.</Banner>}
      {a.seeProfessional && <Banner tone="warn">{a.seeProfessional}</Banner>}
      {result.warnings.map((w) => <Banner tone="warn" key={w}>{w}</Banner>)}

      <div className="card hero">
        <div>Năng lượng ước tính</div>
        <div className="total">{a.estimate.kcal.min}–{a.estimate.kcal.max} <small>kcal</small></div>
        <p>Ước lượng từ ảnh và ghi chú, có thể sai lệch nhiều. Không phải chẩn đoán y khoa.</p>
      </div>
      <div className="macros">
        {macros.map(([label, r]) => <div className="stat" key={label}><small>{label}</small><strong>{r.min}–{r.max} g</strong></div>)}
      </div>
      <div className="card">
        {result.foodGroups.map((g) => <span className="pill" key={g}>{FOOD_LABELS[g]}</span>)}
        <p className="muted">Nước {result.totals.waterMl} ml · Ngủ {result.totals.sleepHours ?? '?'} giờ · Vận động {result.totals.exerciseMin} phút</p>
      </div>

      {a.positives.length > 0 && (
        <div className="card">
          <div className="card-head"><h2>Điểm tốt</h2></div>
          <ul className="points">{a.positives.map((p, i) => <li key={i}><Icon name="check" size={20} /><span>{p}</span></li>)}</ul>
        </div>
      )}
      {a.improvements.length > 0 && (
        <div className="card">
          <div className="card-head"><h2>Cần chỉnh</h2></div>
          <ul className="points fix">{a.improvements.map((p, i) => <li key={i}><Icon name="alert" size={20} /><span>{p.text}</span></li>)}</ul>
        </div>
      )}
      <div className="card">
        <div className="card-head"><h2>Gợi ý cho ngày mai</h2></div>
        {a.suggestions.map((s, i) => (
          <div className="suggest" key={i}>
            <span className="step-num">{i + 1}</span>
            <div><strong>{s.title}</strong><div>{s.detail}</div><div className="muted">Thành phần: {s.ingredients.join(', ')}</div></div>
          </div>
        ))}
        <p className="muted">Nếu bạn bị dị ứng, hãy tự kiểm tra thành phần, kể cả nước chấm và gia vị.</p>
      </div>
      {a.supplements.length > 0 && (
        <div className="card">
          <div className="card-head"><h2>Bổ sung (cân nhắc)</h2></div>
          {a.supplements.map((s, i) => <p key={i}><strong>{s.name}</strong>: {s.reason} {s.caution}</p>)}
          <Banner tone="warn">Hãy hỏi bác sĩ hoặc dược sĩ trước khi dùng.</Banner>
        </div>
      )}
      {a.routine.length > 0 && (
        <div className="card">
          <div className="card-head"><h2>Lịch gợi ý ngày mai</h2></div>
          <ul className="timeline">
            {a.routine.map((r, i) => (
              <li key={i} className={r.changed ? 'changed' : ''}>
                <strong>{r.time}</strong>
                <div>{r.activity} {r.changed && <span className="pill">đổi</span>}{r.reason && <div className="muted">{r.reason}</div>}</div>
              </li>
            ))}
          </ul>
        </div>
      )}
      <details className="card">
        <summary>Các món đã nhận diện ({a.meals.length})</summary>
        <ul>{a.meals.map((m) => <li key={m.entryId}>{m.description} <span className="muted">(độ tin cậy {CONFIDENCE_LABELS[m.confidence]})</span></li>)}</ul>
        <p className="muted">Model: {result.model}</p>
      </details>
    </>
  )
}
