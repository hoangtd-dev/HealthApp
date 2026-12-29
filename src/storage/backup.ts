import { z } from 'zod'
import { analysisSchema, FOOD_GROUPS } from '../../shared/schema'
import { randomHex } from '../domain/day'
import type { Device } from '../domain/types'
import { allDayMeta, allEntries, allPhotos, clearDb, putRaw } from './db'
import * as local from './local'

const dayKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const id = z.string().regex(/^[a-z0-9]{4,32}$/)
const strings = z.array(z.string().max(200)).max(100)

const short = z.string().max(100)
const detail = z.object({
  depth: z.enum(['gon', 'chi_tiet']), focus: strings, complaints: strings,
  targetWeightKg: z.number().optional(), waistCm: z.number().optional(),
  job: z.enum(['ngoi', 'dung', 'tay_chan', 'ca_dem']).optional(),
  dietStyle: z.enum(['thuong', 'chay_trung_sua', 'thuan_chay', 'it_tinh_bot']).optional(),
  mealSource: z.enum(['tu_nau', 'ket_hop', 'an_ngoai']).optional(), mealsPerDay: z.enum(['2', '3', '4']).optional(),
  budget: z.enum(['tiet_kiem', 'vua', 'thoai_mai']).optional(), coffee: z.enum(['khong', 'mot', 'nhieu']).optional(),
  alcohol: z.enum(['khong', 'thinh_thoang', 'thuong_xuyen']).optional(), smoking: z.enum(['khong', 'co']).optional(),
  favorites: strings, supplements: strings, familyHistory: strings,
  bloodPressure: short, bloodSugar: short, bloodLipid: short, note: z.string().max(1000),
})
const profile = z.object({
  detail: detail.optional(),
  age: z.number().min(1).max(120), sex: z.enum(['nam', 'nu']), heightCm: z.number().min(50).max(250),
  weightKg: z.number().min(10).max(400), activityLevel: z.enum(['it', 'nhe', 'vua', 'nhieu']),
  goal: z.enum(['giu_can', 'giam_can', 'tang_can', 'an_lanh_manh']), allergies: strings, dislikes: strings,
  conditions: strings, medications: strings, pregnancy: z.enum(['khong', 'mang_thai', 'cho_con_bu']),
  eatingDisorderHistory: z.boolean(), updatedAt: z.string(),
})
const routine = z.object({
  items: z.array(z.object({
    id: z.string(), kind: z.enum(['thuc_day', 'di_ngu', 'tam', 'an', 'lam_viec_hoc', 'van_dong', 'khac']),
    label: z.string(), start: z.string(), end: z.string().optional(),
    days: z.enum(['hang_ngay', 'ngay_thuong', 'cuoi_tuan']), fixed: z.boolean(),
  })),
  note: z.string(), updatedAt: z.string(),
})
// Kết quả đã qua bộ lọc an toàn nên số gợi ý có thể khác 2-3.
const storedAnalysis = analysisSchema.extend({
  suggestions: z.array(analysisSchema.shape.suggestions.element),
  routine: z.array(analysisSchema.shape.routine.element),
  seeProfessional: z.string().nullable(),
})
const result = z.object({
  day: dayKey, analyzedAt: z.string(), model: z.string(), completeness: z.enum(['du', 'chua_du']),
  analysis: storedAnalysis, foodGroups: z.array(z.enum(FOOD_GROUPS)),
  totals: z.object({ waterMl: z.number(), sleepHours: z.number().nullable(), exerciseMin: z.number() }),
  log: z.array(z.string()), protectedReasons: z.array(z.string()), warnings: z.array(z.string()),
})
const base = { id, userId: id, day: dayKey, at: z.string().optional(), createdAt: z.string(), updatedAt: z.string() }
const entry = z.discriminatedUnion('kind', [
  z.object({ ...base, kind: z.literal('meal'), photoId: id.optional(), note: z.string() }),
  z.object({ ...base, kind: z.literal('water'), ml: z.number() }),
  z.object({ ...base, kind: z.literal('sleep'), bedTime: z.string(), wakeTime: z.string(), quality: z.enum(['kem', 'thuong', 'tot']).optional() }),
  z.object({ ...base, kind: z.literal('habit'), label: z.string(), time: z.string() }),
  z.object({ ...base, kind: z.literal('exercise'), name: z.string(), minutes: z.number(), intensity: z.enum(['nhe', 'vua', 'manh']) }),
])

export const backupSchema = z.object({
  app: z.literal('nhat-ky-dinh-duong'),
  version: z.literal(local.DATA_VERSION),
  exportedAt: z.string(),
  users: z.array(z.object({
    id, name: z.string().max(60),
    profile: profile.nullable(), routine: routine.nullable(),
    results: z.record(dayKey, result),
    exports: z.array(z.object({ exportId: id, userId: id, day: dayKey, entryIds: z.array(z.string()), createdAt: z.string(), quick: z.boolean().optional() })),
    entries: z.array(entry),
    days: z.array(z.object({ userId: id, day: dayKey, loggedAllMeals: z.boolean() })),
    photos: z.array(z.object({ id, userId: id, width: z.number(), height: z.number(), type: z.string(), data: z.string() })),
  })).min(1).max(10),
})
export type Backup = z.infer<typeof backupSchema>

async function toBase64(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}
const fromBase64 = (data: string, type: string) => new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type })

/** File sao lưu không chứa mã hộp thư (mã bí mật). */
export async function buildBackup(): Promise<Backup> {
  const device = local.loadDevice()
  const users = await Promise.all((device?.users ?? []).map(async (u) => ({
    id: u.id, name: u.name,
    profile: local.loadProfile(u.id), routine: local.loadRoutine(u.id),
    results: local.loadResults(u.id), exports: local.loadExports(u.id),
    entries: await allEntries(u.id), days: await allDayMeta(u.id),
    photos: await Promise.all((await allPhotos(u.id)).map(async (p) => ({
      id: p.id, userId: p.userId, width: p.width, height: p.height, type: p.blob.type, data: await toBase64(p.blob),
    }))),
  })))
  return { app: 'nhat-ky-dinh-duong', version: local.DATA_VERSION, exportedAt: new Date().toISOString(), users }
}

export function parseBackup(text: string): Backup {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { throw new Error('File không phải JSON.') }
  const parsed = backupSchema.safeParse(raw)
  if (!parsed.success) throw new Error('File sao lưu không đúng định dạng hoặc khác phiên bản.')
  return parsed.data
}

/** Thay toàn bộ dữ liệu trên máy bằng dữ liệu trong file. */
export async function restoreBackup(backup: Backup) {
  const inboxCode = local.loadDevice()?.inboxCode ?? randomHex(16)
  const device: Device = {
    inboxCode, activeUserId: backup.users[0].id, users: backup.users.map(({ id, name }) => ({ id, name })),
  }
  await clearDb()
  local.clearLocal()
  for (const u of backup.users) {
    await putRaw(u.entries, u.photos.map(({ data, type, ...p }) => ({ ...p, blob: fromBase64(data, type) })), u.days)
    if (u.profile) local.saveProfile(u.id, u.profile)
    if (u.routine) local.saveRoutine(u.id, u.routine)
    local.saveResults(u.id, u.results)
    local.saveExports(u.id, u.exports)
  }
  local.saveDevice(device)
}
