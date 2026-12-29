import { ALCOHOL_LABELS, BUDGET_LABELS, COFFEE_LABELS, DIET_LABELS, JOB_LABELS, MEALS_LABELS, SMOKING_LABELS, SOURCE_LABELS } from '../domain/labels'
import type { Profile } from '../domain/types'

/** Chỉ đưa vào lời nhắc những mục đã điền. */
export function detailLines(p: Profile, isProtected: boolean): string {
  const bmi = p.weightKg / (p.heightCm / 100) ** 2
  const d = p.detail
  const pick = <T extends string>(labels: Record<T, string>, v?: T) => (v ? labels[v] : '')
  const rows: [string, string | undefined][] = [
    ['BMI (chỉ để tham khảo)', p.age >= 18 && p.pregnancy !== 'mang_thai' ? bmi.toFixed(1) : ''],
    ['Muốn tập trung vào', d?.focus.join(', ')],
    ['Triệu chứng hay gặp', d?.complaints.join(', ')],
    // Chế độ bảo vệ: không gửi cân nặng mục tiêu.
    ['Cân nặng mong muốn', !isProtected && d?.targetWeightKg ? `${d.targetWeightKg} kg` : ''],
    ['Vòng eo', d?.waistCm ? `${d.waistCm} cm` : ''],
    ['Công việc', pick(JOB_LABELS, d?.job)],
    ['Kiểu ăn', pick(DIET_LABELS, d?.dietStyle)],
    ['Nguồn bữa ăn', pick(SOURCE_LABELS, d?.mealSource)],
    ['Số bữa thường ngày', pick(MEALS_LABELS, d?.mealsPerDay)],
    ['Ngân sách ăn uống', pick(BUDGET_LABELS, d?.budget)],
    ['Món thích', d?.favorites.join(', ')],
    ['Cà phê', pick(COFFEE_LABELS, d?.coffee)],
    ['Rượu bia', pick(ALCOHOL_LABELS, d?.alcohol)],
    ['Hút thuốc', pick(SMOKING_LABELS, d?.smoking)],
    ['Thực phẩm bổ sung đang dùng', d?.supplements.join(', ')],
    ['Gia đình có bệnh', d?.familyHistory.join(', ')],
    ['Huyết áp gần đây', d?.bloodPressure],
    ['Đường huyết gần đây', d?.bloodSugar],
    ['Mỡ máu gần đây', d?.bloodLipid],
    ['Người dùng ghi thêm', d?.note],
  ]
  return rows.filter(([, v]) => v).map(([k, v]) => `- ${k}: ${v}`).join('\n')
}
