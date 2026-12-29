import { containsTerm, findBlocked } from './allergens'
import { isWeekend } from './day'
import type { AiAnalysis, DayKey, DayResult, Profile, Routine } from './types'

export function protectedReasons(p: Profile, aiSignals = false): string[] {
  const reasons: string[] = []
  if (p.age < 18) reasons.push('Dưới 18 tuổi')
  if (p.pregnancy === 'mang_thai') reasons.push('Đang mang thai')
  if (p.pregnancy === 'cho_con_bu') reasons.push('Đang cho con bú')
  if (p.eatingDisorderHistory) reasons.push('Từng hoặc đang có rối loạn ăn uống')
  if (p.goal === 'giam_can' && p.weightKg / (p.heightCm / 100) ** 2 < 18.5) reasons.push('Cân nặng đang thấp so với chiều cao')
  if (aiSignals) reasons.push('Ghi chú trong ngày có dấu hiệu cần để ý về ăn uống')
  return reasons
}

const DIET_PHRASES = ['giảm cân', 'giảm calo', 'cắt calo', 'giảm năng lượng', 'thâm hụt', 'ăn kiêng', 'nhịn ăn', 'bỏ bữa để']
const pushesDiet = (s: string) => DIET_PHRASES.some((d) => containsTerm(s, d))

const FALLBACKS = [
  { title: 'Thêm một phần rau luộc', detail: 'Thêm một chén rau luộc vào bữa chính.', ingredients: ['rau cải'] },
  { title: 'Ăn một phần trái cây', detail: 'Chọn loại trái cây bạn thích và không bị dị ứng.', ingredients: ['trái cây'] },
  { title: 'Uống nước đều trong ngày', detail: 'Để sẵn bình nước bên cạnh và uống từng ít một.', ingredients: ['nước lọc'] },
]

export function applyRoutine(ai: AiAnalysis['routine'], routine: Routine | null, day: DayKey) {
  const weekend = isWeekend(day)
  const fixed = (routine?.items ?? []).filter((i) => i.fixed && i.days !== (weekend ? 'ngay_thuong' : 'cuoi_tuan'))
  const same = (a: string, b: string) => a.normalize('NFC').toLowerCase().trim() === b.normalize('NFC').toLowerCase().trim()
  const kept = ai.filter((r) => !fixed.some((f) => same(f.label, r.activity)))
  const forced = fixed.map((f) => ({ time: f.start, activity: f.label, reason: null, changed: false }))
  return [...kept, ...forced].sort((a, b) => a.time.localeCompare(b.time))
}

export function applySafety(
  analysis: AiAnalysis, profile: Profile, completeness: DayResult['completeness'],
): { analysis: AiAnalysis; protectedReasons: string[]; warnings: string[] } {
  const reasons = protectedReasons(profile, analysis.eatingDisorderSignals)
  const avoid = [...profile.allergies, ...profile.dislikes]
  const warnings: string[] = []

  let improvements = analysis.improvements
  if (completeness === 'chua_du') improvements = improvements.filter((i) => i.type !== 'thieu')

  let suggestions = analysis.suggestions.filter((s) => !findBlocked([s.title, ...s.ingredients].join(', '), avoid))
  const hidden = analysis.suggestions.length - suggestions.length
  if (hidden) warnings.push(`Đã ẩn ${hidden} gợi ý vì có món bạn dị ứng hoặc không thích.`)

  let supplements = analysis.supplements.filter((s) => !findBlocked(s.name, profile.allergies))
  if (profile.age < 18) supplements = []

  if (reasons.length) {
    improvements = improvements.filter((i) => !pushesDiet(i.text))
    suggestions = suggestions.filter((s) => !pushesDiet(`${s.title}. ${s.detail}`))
  }
  for (const f of FALLBACKS) {
    if (suggestions.length >= 2) break
    if (!findBlocked([f.title, ...f.ingredients].join(', '), avoid)) suggestions.push(f)
  }

  let details = analysis.details
  if (details) {
    const ok = (s: string) => !findBlocked(s, avoid) && !(reasons.length && pushesDiet(s))
    const keep = (s: string | null) => (s && ok(s) ? s : null)
    const l = details.lifestyle
    details = {
      // Chế độ bảo vệ: không chia calo theo từng bữa.
      mealBreakdown: reasons.length ? [] : details.mealBreakdown,
      nutrients: details.nutrients.filter((n) => ok(n.note) && !(completeness === 'chua_du' && n.level === 'thap')),
      lifestyle: { mealTiming: keep(l.mealTiming), sleep: keep(l.sleep), water: keep(l.water), activity: keep(l.activity) },
      focusNotes: details.focusNotes.filter((f) => ok(f.text)),
    }
  }

  const seeProfessional = reasons.length
    ? 'Bạn nên trao đổi với bác sĩ hoặc chuyên gia dinh dưỡng. App không đặt mục tiêu giảm calo cho bạn.'
      + (analysis.seeProfessional ? ` ${analysis.seeProfessional}` : '')
    : analysis.seeProfessional

  return {
    analysis: { ...analysis, improvements, suggestions, supplements, seeProfessional, details },
    protectedReasons: reasons,
    warnings,
  }
}
