import { CONFIDENCE_LABELS, FOOD_LABELS } from '../domain/labels'
import type { DayResult } from '../domain/types'

export function ResultView({ result }: { result: DayResult }) {
  const a = result.analysis
  const rows: [string, { min: number; max: number }, string][] = [
    ['Năng lượng', a.estimate.kcal, 'kcal'], ['Đạm', a.estimate.proteinG, 'g'], ['Tinh bột', a.estimate.carbG, 'g'],
    ['Chất béo', a.estimate.fatG, 'g'], ['Chất xơ', a.estimate.fiberG, 'g'],
  ]
  return (
    <>
      {result.completeness === 'chua_du' && <div className="card warn">Ngày này ghi chưa đầy đủ, nên app không kết luận thiếu chất.</div>}
      {a.seeProfessional && <div className="card warn">{a.seeProfessional}</div>}
      {result.warnings.map((w) => <div className="card warn" key={w}>{w}</div>)}
      <div className="card">
        <h2>Ước tính dinh dưỡng</h2>
        {rows.map(([label, r, unit]) => (
          <div className="row" key={label}><span className="grow">{label}</span><strong>{r.min}–{r.max} {unit}</strong></div>
        ))}
        <p className="muted">Số liệu ước lượng từ ảnh và ghi chú, có thể sai lệch nhiều. Không phải chẩn đoán y khoa.</p>
        <div>{result.foodGroups.map((g) => <span className="tag" key={g}>{FOOD_LABELS[g]}</span>)}</div>
        <p className="muted">Nước {result.totals.waterMl} ml · Ngủ {result.totals.sleepHours ?? '?'} giờ · Vận động {result.totals.exerciseMin} phút</p>
      </div>
      {a.positives.length > 0 && <div className="card brand"><h2>Điểm tốt</h2><ul>{a.positives.map((p, i) => <li key={i}>{p}</li>)}</ul></div>}
      {a.improvements.length > 0 && <div className="card"><h2>Cần chỉnh</h2><ul>{a.improvements.map((p, i) => <li key={i}>{p.text}</li>)}</ul></div>}
      <div className="card">
        <h2>Gợi ý cho ngày mai</h2>
        {a.suggestions.map((s, i) => (
          <p key={i}><strong>{s.title}</strong><br />{s.detail}<br /><span className="muted">Thành phần: {s.ingredients.join(', ')}</span></p>
        ))}
        <p className="muted">Nếu bạn bị dị ứng, hãy tự kiểm tra thành phần, kể cả nước chấm và gia vị.</p>
      </div>
      {a.supplements.length > 0 && (
        <div className="card warn">
          <h2>Bổ sung (cân nhắc)</h2>
          {a.supplements.map((s, i) => <p key={i}><strong>{s.name}</strong>: {s.reason} {s.caution}</p>)}
          <p><strong>Hãy hỏi bác sĩ hoặc dược sĩ trước khi dùng.</strong></p>
        </div>
      )}
      {a.routine.length > 0 && (
        <div className="card">
          <h2>Lịch gợi ý ngày mai</h2>
          {a.routine.map((r, i) => (
            <p key={i}><strong>{r.time}</strong> {r.activity} {r.changed && <span className="tag">đổi</span>}
              {r.reason && <><br /><span className="muted">{r.reason}</span></>}</p>
          ))}
        </div>
      )}
      <details className="card">
        <summary>Các món đã nhận diện</summary>
        <ul>{a.meals.map((m) => <li key={m.entryId}>{m.description} <span className="muted">(độ tin cậy {CONFIDENCE_LABELS[m.confidence]})</span></li>)}</ul>
        <p className="muted">Model: {result.model}</p>
      </details>
    </>
  )
}
