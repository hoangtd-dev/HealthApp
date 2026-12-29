import type { DayKey, DayResult } from './types'

export type Shown = DayResult & { partial: boolean }

/** Gộp kết quả chốt ngày và phân tích tạm; ngày có cả hai thì lấy bản mới hơn. */
export function latestByDay(results: Record<DayKey, DayResult>, checks: Record<DayKey, DayResult>) {
  const out: Record<DayKey, Shown> = {}
  for (const [day, r] of Object.entries(results)) out[day] = { ...r, partial: false }
  for (const [day, c] of Object.entries(checks)) {
    if (!out[day] || c.analyzedAt > out[day].analyzedAt) out[day] = { ...c, partial: true }
  }
  return out
}
