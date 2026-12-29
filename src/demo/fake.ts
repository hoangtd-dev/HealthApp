import type { SavePayload } from '../../shared/schema'
import type { ExportRecord } from '../domain/types'

export function fakeAnalysis(mealIds: string[]): SavePayload['analysis'] {
  return {
    meals: mealIds.map((entryId, i) => ({ entryId, description: i % 2 ? 'Cơm, thịt kho và canh rau (mẫu)' : 'Phở bò (mẫu)', foodGroups: i % 2 ? ['tinh_bot', 'thit_do', 'rau'] : ['tinh_bot', 'thit_do'], confidence: 'vua' })),
    estimate: { kcal: { min: 1500, max: 1900 }, proteinG: { min: 60, max: 85 }, carbG: { min: 180, max: 240 }, fatG: { min: 45, max: 70 }, fiberG: { min: 12, max: 20 } },
    dayLooksComplete: true,
    positives: ['Có đủ đạm trong các bữa chính.', 'Bạn đã ghi lại lượng nước.'],
    improvements: [{ type: 'thieu', text: 'Rau còn hơi ít.' }, { type: 'thoi_quen', text: 'Nên đi ngủ sớm hơn một chút.' }],
    suggestions: [
      { title: 'Thêm rau vào bữa trưa', detail: 'Một chén rau luộc hoặc canh rau.', ingredients: ['rau cải'] },
      { title: 'Ăn trái cây buổi xế', detail: 'Một quả chuối hoặc vài miếng đu đủ.', ingredients: ['chuối', 'đu đủ'] },
    ],
    supplements: [],
    routine: [{ time: '06:30', activity: 'Thức dậy', reason: null, changed: false }, { time: '22:15', activity: 'Đi ngủ', reason: 'Ngủ sớm hơn 15 phút.', changed: true }],
    intake: {
      sugarG: { min: 20, max: 35 }, sodiumMg: { min: 2600, max: 3400 }, satFatG: { min: 14, max: 22 }, caffeineMg: { min: 0, max: 0 },
      sources: [{ nutrient: 'sodium', food: 'nước phở' }, { nutrient: 'sodium', food: 'thịt kho' }],
    },
    eatingDisorderSignals: false,
    seeProfessional: null,
  }
}

export const demoPayload = (r: ExportRecord): SavePayload =>
  ({ exportId: r.exportId, day: r.day, model: 'dữ liệu mẫu', analysis: fakeAnalysis(r.entryIds) })
