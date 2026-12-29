import { findBlocked } from './allergens'
import { addDays } from './day'
import { FOOD_LABELS } from './labels'
import type { DayKey, DayResult, FoodGroup, Profile } from './types'

export const lastDays = (end: DayKey, n = 7) => Array.from({ length: n }, (_, i) => addDays(end, i - n + 1))

const ADVICE: Partial<Record<FoodGroup, { food: string; idea: string; alternative: string }>> = {
  rau: { food: 'rau', idea: 'thêm rau vào mỗi bữa chính', alternative: 'chọn loại rau bạn ăn được' },
  trai_cay: { food: 'trái cây', idea: 'thêm 1-2 phần trái cây mỗi ngày', alternative: 'chọn loại quả bạn ăn được' },
  ca_hai_san: { food: 'cá', idea: 'thử ăn cá 1-2 bữa mỗi tuần', alternative: 'thay bằng hạt lanh, hạt chia hoặc óc chó để có thêm omega-3' },
  dau_hat: { food: 'đậu', idea: 'thêm đậu hoặc hạt vài lần mỗi tuần', alternative: 'chọn loại đậu hoặc hạt bạn ăn được' },
  ngu_coc_nguyen_hat: { food: 'gạo lứt', idea: 'thử gạo lứt hoặc yến mạch', alternative: 'thử khoai lang hoặc bắp' },
}

/** Chỉ nhắc khi có đủ ít nhất 5 ngày ghi đầy đủ trong 7 ngày. */
export function weeklyReminders(results: Record<DayKey, DayResult>, end: DayKey, profile: Profile) {
  const full = lastDays(end).map((d) => results[d]).filter((r) => r?.completeness === 'du')
  if (full.length < 5) return { completeDays: full.length, reminders: [] as string[] }
  const seen = new Set(full.flatMap((r) => r.foodGroups))
  const avoid = [...profile.allergies, ...profile.dislikes]
  const reminders = (Object.keys(ADVICE) as FoodGroup[]).filter((g) => !seen.has(g)).map((g) => {
    const a = ADVICE[g]!
    return `7 ngày qua chưa thấy nhóm "${FOOD_LABELS[g]}": ${findBlocked(a.food, avoid) ? a.alternative : a.idea}.`
  })
  return { completeDays: full.length, reminders }
}
