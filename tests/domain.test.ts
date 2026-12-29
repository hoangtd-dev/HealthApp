import { describe, expect, it } from 'vitest'
import { containsTerm, findBlocked } from '../src/domain/allergens'
import { sleepHours } from '../src/domain/day'
import { applyRoutine, applySafety, protectedReasons } from '../src/domain/safety'
import type { DayResult, Profile } from '../src/domain/types'
import { lastDays, weeklyReminders } from '../src/domain/weekly'
import { fakeAnalysis } from '../src/demo/fake'
import { fitSize } from '../src/storage/image'

const profile: Profile = {
  age: 30, sex: 'nu', heightCm: 160, weightKg: 55, activityLevel: 'nhe', goal: 'giam_can', allergies: [], dislikes: [],
  conditions: [], medications: [], pregnancy: 'khong', eatingDisorderHistory: false, updatedAt: '',
}

describe('dị ứng', () => {
  it('giữ dấu tiếng Việt', () => {
    expect(containsTerm('cá hồi áp chảo', 'cá')).toBe(true)
    expect(containsTerm('cà chua', 'cá')).toBe(false)
  })
  it('bắt từ đồng nghĩa', () => {
    expect(findBlocked('rau chấm nước mắm', ['cá'])).toBe('cá')
    expect(findBlocked('lạc rang', ['đậu phộng'])).toBe('đậu phộng')
    expect(findBlocked('tôm hấp', ['hải sản'])).toBe('hải sản')
  })
})

describe('quy tắc an toàn', () => {
  it('bật chế độ bảo vệ', () => {
    expect(protectedReasons(profile)).toEqual([])
    expect(protectedReasons({ ...profile, age: 16 })).toHaveLength(1)
    expect(protectedReasons({ ...profile, weightKg: 42 })).toHaveLength(1)
    expect(protectedReasons(profile, true)).toHaveLength(1)
  })
  it('ngày chưa đủ thì không kết luận thiếu', () => {
    const out = applySafety(fakeAnalysis(['a']), profile, 'chua_du')
    expect(out.analysis.improvements.every((i) => i.type !== 'thieu')).toBe(true)
  })
  it('lọc món dị ứng và vẫn còn đủ 2 gợi ý', () => {
    const out = applySafety(fakeAnalysis(['a']), { ...profile, allergies: ['chuối'] }, 'du')
    expect(out.analysis.suggestions.some((s) => s.ingredients.includes('chuối'))).toBe(false)
    expect(out.analysis.suggestions.length).toBeGreaterThanOrEqual(2)
    expect(out.warnings).toHaveLength(1)
  })
  it('bỏ lời khuyên giảm calo và bổ sung khi dưới 18', () => {
    const ai = fakeAnalysis(['a'])
    ai.improvements = [{ type: 'thua', text: 'Nên giảm calo buổi tối.' }]
    ai.supplements = [{ name: 'Sắt', reason: 'x', caution: 'y' }]
    const out = applySafety(ai, { ...profile, age: 15 }, 'du')
    expect(out.analysis.improvements).toEqual([])
    expect(out.analysis.supplements).toEqual([])
    expect(out.analysis.seeProfessional).toContain('bác sĩ')
  })
  it('không cho AI dời giờ cố định', () => {
    const routine = { note: '', updatedAt: '', items: [{ id: '1', kind: 'lam_viec_hoc' as const, label: 'Đi làm', start: '08:00', days: 'ngay_thuong' as const, fixed: true }] }
    const ai = [{ time: '09:00', activity: 'đi làm', reason: 'x', changed: true }]
    expect(applyRoutine(ai, routine, '2026-12-30')).toEqual([{ time: '08:00', activity: 'Đi làm', reason: null, changed: false }])
    expect(applyRoutine(ai, routine, '2027-01-02')).toEqual(ai) // thứ Bảy
  })
})

describe('tuần và tiện ích', () => {
  const day = (d: string, completeness: 'du' | 'chua_du') => ({ day: d, completeness, foodGroups: ['tinh_bot', 'rau'] }) as unknown as DayResult
  const results = (n: number) => Object.fromEntries(lastDays('2026-12-29').slice(0, n).map((d) => [d, day(d, 'du')]))
  it('cần 5 ngày đủ mới nhắc, dị ứng cá thì gợi ý thay thế', () => {
    expect(weeklyReminders(results(4), '2026-12-29', profile).reminders).toEqual([])
    expect(weeklyReminders(results(5), '2026-12-29', profile).reminders.join(' ')).toContain('ăn cá')
    const allergic = weeklyReminders(results(5), '2026-12-29', { ...profile, allergies: ['cá'] }).reminders.join(' ')
    expect(allergic).not.toContain('ăn cá')
    expect(allergic).toContain('hạt lanh')
  })
  it('tính giờ ngủ qua đêm và kích thước ảnh', () => {
    expect(sleepHours('22:30', '06:00')).toBe(7.5)
    expect(fitSize(4000, 3000)).toEqual({ width: 1024, height: 768 })
    expect(fitSize(500, 400)).toEqual({ width: 500, height: 400 })
  })
})
