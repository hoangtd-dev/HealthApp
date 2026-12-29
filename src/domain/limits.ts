import { containsTerm } from './allergens'
import type { AiAnalysis, DayResult, Profile } from './types'

export type NutrientKey = 'sugarG' | 'sodiumMg' | 'satFatG' | 'caffeineMg'
export interface Limit { key: NutrientKey; label: string; unit: string; limit: number; why: string }
export interface Assessment extends Limit { range: { min: number; max: number }; status: 'over' | 'near' | 'ok'; sources: string[] }

const SOURCE_KEY = { sugarG: 'sugar', sodiumMg: 'sodium', satFatG: 'satFat', caffeineMg: 'caffeine' } as const
const ACTIVITY = { it: 1.2, nhe: 1.375, vua: 1.55, nhieu: 1.725 }

/** Năng lượng cần mỗi ngày (Mifflin-St Jeor), chỉ dùng để quy đổi mức % sang gam. */
export function energyNeed(p: Profile) {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'nam' ? 5 : -161)
  return base * ACTIVITY[p.activityLevel]
}

const has = (p: Profile, terms: string[]) => p.conditions.some((c) => terms.some((t) => containsTerm(c, t)))

/** Mức tham khảo tối đa mỗi ngày. Người có rối loạn ăn uống: không đưa ra con số. */
export function dailyLimits(p: Profile): Limit[] {
  if (p.eatingDisorderHistory) return []
  const lowSalt = has(p, ['huyết áp'])
  const sodium: Limit = { key: 'sodiumMg', label: 'Muối (natri)', unit: 'mg', limit: lowSalt ? 1500 : 2000,
    why: lowSalt ? 'mức chặt hơn vì bạn khai bệnh huyết áp' : p.age < 18 ? 'mức người lớn, trẻ em cần ít hơn' : 'WHO: dưới 2.000 mg natri (5 g muối)' }
  const nursing = p.pregnancy !== 'khong'
  const caffeine: Limit = { key: 'caffeineMg', label: 'Caffeine', unit: 'mg',
    limit: p.age < 18 ? Math.round(3 * p.weightKg) : nursing ? 200 : 400,
    why: p.age < 18 ? 'EFSA: 3 mg cho mỗi kg cân nặng' : nursing ? 'mức cho thai kỳ, cho con bú' : 'EFSA: tối đa 400 mg ở người lớn' }
  if (p.age < 18) return [sodium, caffeine]

  const kcal = energyNeed(p)
  const diabetic = has(p, ['tiểu đường', 'đái tháo đường'])
  return [
    { key: 'sugarG', label: 'Đường thêm', unit: 'g', limit: Math.round((kcal * (diabetic ? 0.05 : 0.1)) / 4),
      why: diabetic ? 'mức chặt hơn (5% năng lượng) vì bạn khai tiểu đường' : 'WHO: dưới 10% năng lượng' },
    sodium,
    { key: 'satFatG', label: 'Béo bão hòa', unit: 'g', limit: Math.round((kcal * 0.1) / 9), why: 'WHO: tối đa 10% năng lượng' },
    caffeine,
  ]
}

/** So điểm giữa của khoảng ước lượng với mức tham khảo. */
export function assess(analysis: AiAnalysis, profile: Profile): Assessment[] {
  const intake = analysis.intake
  if (!intake) return []
  return dailyLimits(profile).map((l) => {
    const range = intake[l.key]
    const mid = (range.min + range.max) / 2
    const status = mid > l.limit ? 'over' : range.max > l.limit || mid > l.limit * 0.8 ? 'near' : 'ok'
    return { ...l, range, status, sources: intake.sources.filter((s) => s.nutrient === SOURCE_KEY[l.key]).map((s) => s.food) }
  })
}

export function alcoholWarning(foodGroups: string[], p: Profile) {
  if (!foodGroups.includes('ruou_bia')) return null
  if (p.pregnancy !== 'khong') return 'Có rượu bia. Khi mang thai hoặc cho con bú không nên uống, hãy hỏi bác sĩ.'
  if (p.age < 18) return 'Có rượu bia. Người dưới 18 tuổi không nên uống.'
  return null
}

export const TIPS: Record<NutrientKey, string> = {
  sugarG: 'Chọn đồ uống không đường hoặc giảm nửa đường, để đồ ngọt cho dịp đặc biệt.',
  sodiumMg: 'Húp ít nước dùng, chấm nhẹ tay, bớt đồ muối chua và đồ chế biến sẵn.',
  satFatG: 'Chọn món luộc, hấp thay cho chiên, bỏ bớt mỡ và da.',
  caffeineMg: 'Bớt một ly cà phê hoặc trà đặc, tránh uống sau buổi trưa.',
}

/** Chất nào hay vượt mức trong các ngày đã phân tích. */
export function weeklyExcess(results: DayResult[], profile: Profile) {
  const found = new Map<NutrientKey, { label: string; days: number; sources: Set<string> }>()
  for (const r of results) {
    for (const a of assess(r.analysis, profile)) {
      if (a.status !== 'over') continue
      const item = found.get(a.key) ?? { label: a.label, days: 0, sources: new Set<string>() }
      item.days++
      a.sources.forEach((s) => item.sources.add(s))
      found.set(a.key, item)
    }
  }
  return [...found].map(([key, v]) => ({ key, label: v.label, days: v.days, sources: [...v.sources].slice(0, 4), tip: TIPS[key] }))
    .sort((a, b) => b.days - a.days)
}
