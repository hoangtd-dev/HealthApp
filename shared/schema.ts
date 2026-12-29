import { z } from 'zod'

// Không dùng eval, để chạy được với Content-Security-Policy chặt.
z.config({ jitless: true })

export const FOOD_GROUPS = ['rau', 'trai_cay', 'tinh_bot', 'ngu_coc_nguyen_hat', 'thit_do', 'gia_cam',
  'ca_hai_san', 'trung', 'sua', 'dau_hat', 'do_ngot', 'do_chien', 'ruou_bia'] as const

const text = z.string().trim().min(1).max(600)
const range = (limit: number) =>
  z.object({ min: z.number().min(0).max(limit), max: z.number().min(0).max(limit) })
    .refine((r) => r.min <= r.max, 'min phải nhỏ hơn hoặc bằng max')

const note = z.string().max(600).nullable()
export const NUTRIENTS = ['duong', 'muoi', 'chat_beo_bao_hoa', 'chat_xo', 'canxi', 'sat', 'vitamin'] as const

export const detailsSchema = z.object({
  mealBreakdown: z.array(z.object({ entryId: z.string().min(1).max(40), kcal: range(5000), proteinG: range(300), note: text })).max(30),
  nutrients: z.array(z.object({ name: z.enum(NUTRIENTS), level: z.enum(['thap', 'vua', 'cao']), note: text })).max(7),
  lifestyle: z.object({ mealTiming: note, sleep: note, water: note, activity: note }),
  focusNotes: z.array(z.object({ topic: z.string().min(1).max(80), text })).max(8),
})

export const intakeSchema = z.object({
  sugarG: range(1000), sodiumMg: range(30000), satFatG: range(400), caffeineMg: range(3000),
  sources: z.array(z.object({ nutrient: z.enum(['sugar', 'sodium', 'satFat', 'caffeine']), food: z.string().min(1).max(120) })).max(16),
})

export const analysisSchema = z.object({
  meals: z.array(z.object({
    entryId: z.string().min(1).max(40),
    description: text,
    foodGroups: z.array(z.enum(FOOD_GROUPS)).max(13),
    confidence: z.enum(['thap', 'vua', 'cao']),
  })).max(30),
  estimate: z.object({
    kcal: range(10000), proteinG: range(600), carbG: range(1500), fatG: range(600), fiberG: range(200),
  }),
  dayLooksComplete: z.boolean(),
  positives: z.array(text).max(6),
  improvements: z.array(z.object({ type: z.enum(['thieu', 'thua', 'thoi_quen']), text })).max(6),
  suggestions: z.array(z.object({
    title: text, detail: text, ingredients: z.array(z.string().max(80)).max(20),
  })).min(2).max(3),
  supplements: z.array(z.object({ name: text, reason: text, caution: text })).max(3),
  routine: z.array(z.object({
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'giờ phải dạng HH:mm'),
    activity: text,
    reason: z.string().max(600).nullable(),
    changed: z.boolean(),
  })).max(30),
  eatingDisorderSignals: z.boolean(),
  seeProfessional: z.string().max(600).nullable(),
  details: detailsSchema.optional(),
  intake: intakeSchema.optional(),
})

export const saveShape = {
  exportId: z.string().regex(/^[a-z0-9]{6,32}$/),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  model: z.string().min(1).max(80),
  analysis: analysisSchema,
}
export const saveSchema = z.object(saveShape)

export type AiAnalysis = z.infer<typeof analysisSchema>
export type SavePayload = z.infer<typeof saveSchema>
export type InboxItem = SavePayload & { receivedAt: string }
export type FoodGroup = (typeof FOOD_GROUPS)[number]

export const CODE_PATTERN = /^[a-f0-9]{32}$/
