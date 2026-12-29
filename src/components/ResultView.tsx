import { useState } from 'react'
import { CONFIDENCE_LABELS, FOOD_LABELS, LEVEL_LABELS, LIFESTYLE_LABELS, NUTRIENT_LABELS } from '../domain/labels'
import type { DayResult, Profile } from '../domain/types'
import { Icon } from './Icon'
import { Intake } from './Intake'
import { Banner, Segmented } from './ui'

const TABS = { nap: 'Nạp vào', danhgia: 'Đánh giá', ngaymai: 'Gợi ý' }

export function ResultView({ result, profile, quick }: { result: DayResult; profile: Profile; quick?: boolean }) {
  const [tab, setTab] = useState<keyof typeof TABS>('nap')
  const a = result.analysis
  const details = a.details
  const macros: [string, { min: number; max: number }][] = [
    ['Đạm', a.estimate.proteinG], ['Tinh bột', a.estimate.carbG], ['Chất béo', a.estimate.fatG], ['Chất xơ', a.estimate.fiberG],
  ]
  const life = details ? Object.entries(LIFESTYLE_LABELS).filter(([k]) => details.lifestyle[k as keyof typeof LIFESTYLE_LABELS]) : []
  return (
    <>
      {!quick && result.completeness === 'chua_du' && <Banner tone="warn">Ngày này ghi chưa đầy đủ, nên app không kết luận thiếu chất.</Banner>}
      {a.seeProfessional && <Banner tone="warn">{a.seeProfessional}</Banner>}
      {result.warnings.map((w) => <Banner tone="warn" key={w}>{w}</Banner>)}
      <Segmented label="Phần kết quả" value={tab} options={TABS} onChange={setTab} />

      {tab === 'nap' && <>
        <Intake result={result} profile={profile} />
        <div className="card hero">
          <div>Năng lượng ước tính</div>
          <div className="total">{a.estimate.kcal.min}–{a.estimate.kcal.max} <small>kcal</small></div>
          <p>Ước lượng từ ảnh và ghi chú, có thể sai lệch nhiều. Không phải chẩn đoán y khoa.</p>
        </div>
        <div className="macros">
          {macros.map(([label, r]) => <div className="stat" key={label}><small>{label}</small><strong>{r.min}–{r.max} g</strong></div>)}
        </div>
        {details && details.mealBreakdown.length > 0 && (
          <div className="card">
            <div className="card-head"><h2>Từng bữa</h2></div>
            {details.mealBreakdown.map((b) => (
              <p key={b.entryId}>
                <strong>{a.meals.find((m) => m.entryId === b.entryId)?.description}</strong><br />
                {b.kcal.min}–{b.kcal.max} kcal · đạm {b.proteinG.min}–{b.proteinG.max} g<br />
                <span className="muted">{b.note}</span>
              </p>
            ))}
          </div>
        )}
        {details && details.nutrients.length > 0 && (
          <div className="card">
            <div className="card-head"><h2>Chất cần để ý (ước tính)</h2></div>
            {details.nutrients.map((n) => (
              <p key={n.name}><strong>{NUTRIENT_LABELS[n.name]}</strong> <span className="pill">{LEVEL_LABELS[n.level]}</span><br /><span className="muted">{n.note}</span></p>
            ))}
          </div>
        )}
      </>}

      {tab === 'danhgia' && <>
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
        {life.length > 0 && (
          <div className="card">
            <div className="card-head"><h2>Sinh hoạt</h2></div>
            {life.map(([k, label]) => <p key={k}><strong>{label}</strong><br />{details!.lifestyle[k as keyof typeof LIFESTYLE_LABELS]}</p>)}
          </div>
        )}
        {details && details.focusNotes.length > 0 && (
          <div className="card">
            <div className="card-head"><h2>Điều bạn quan tâm</h2></div>
            {details.focusNotes.map((f, i) => <p key={i}><strong>{f.topic}</strong><br />{f.text}</p>)}
          </div>
        )}
        <details className="card">
          <summary>Các món đã nhận diện ({a.meals.length})</summary>
          <ul>{a.meals.map((m) => <li key={m.entryId}>{m.description} <span className="muted">(độ tin cậy {CONFIDENCE_LABELS[m.confidence]})</span></li>)}</ul>
          <p className="muted">Model: {result.model}</p>
        </details>
      </>}

      {tab === 'ngaymai' && <>
        <div className="card">
          <div className="card-head"><h2>{quick ? 'Gợi ý cho phần còn lại của ngày' : 'Gợi ý cho ngày mai'}</h2></div>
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
        {!quick && a.routine.length > 0 && (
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
      </>}
    </>
  )
}
