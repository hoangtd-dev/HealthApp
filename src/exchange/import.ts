import { saveSchema, type SavePayload } from '../../shared/schema'
import { addDays, sleepHours } from '../domain/day'
import { applyRoutine, applySafety } from '../domain/safety'
import type { DayResult, ExportRecord, FoodGroup, Totals, User } from '../domain/types'
import { deleteEntries, entriesFor, getDayMeta } from '../storage/db'
import { loadChecks, saveChecks, loadDevice, loadExports, loadProfile, loadResults, loadRoutine, saveExports, saveResults } from '../storage/local'
import { activityLine } from './prompt'

/** Đọc JSON người dùng dán vào, kể cả khi còn kèm ``` hoặc lời dẫn. */
export function parsePasted(text: string): SavePayload {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('Không thấy JSON trong nội dung đã dán.')
  let raw: unknown
  try { raw = JSON.parse(text.slice(start, end + 1)) } catch {
    throw new Error('JSON bị lỗi hoặc bị cắt. Hãy sao chép lại toàn bộ câu trả lời.')
  }
  const parsed = saveSchema.safeParse(raw)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw new Error(`Kết quả chưa đúng mẫu (${issue.path.join('.')}: ${issue.message}). Hãy bảo Claude sửa lại.`)
  }
  return parsed.data
}

export function findExport(exportId: string): { user: User; record: ExportRecord } | null {
  for (const user of loadDevice()?.users ?? []) {
    const record = loadExports(user.id).find((e) => e.exportId === exportId)
    if (record) return { user, record }
  }
  return null
}

/** Dựng kết quả để xem trước. Chưa ghi và chưa xóa gì. */
export async function buildResult(payload: SavePayload) {
  const found = findExport(payload.exportId)
  if (!found) throw new Error('Kết quả này không khớp lần xuất nào trên máy (có thể đã lưu rồi, hoặc xuất từ máy khác).')
  const { user, record } = found
  if (payload.day !== record.day) throw new Error(`Ngày trong kết quả (${payload.day}) khác ngày đã xuất (${record.day}).`)
  const profile = loadProfile(user.id)
  if (!profile) throw new Error('Chưa có hồ sơ.')

  const previous = loadResults(user.id)[record.day]
  const entries = (await entriesFor(user.id, record.day)).filter((e) => record.entryIds.includes(e.id))
  // Món mới xuất lần này và món đã phân tích trước đó đều phải có trong kết quả.
  const sent = [...new Set([...(previous?.analysis.meals.map((m) => m.entryId) ?? []), ...entries.filter((e) => e.kind === 'meal').map((e) => e.id)])]
  const meals = payload.analysis.meals.filter((m, i, all) => sent.includes(m.entryId) && all.findIndex((x) => x.entryId === m.entryId) === i)
  const missing = sent.filter((id) => !meals.some((m) => m.entryId === id))
  if (missing.length) throw new Error(`Kết quả bỏ sót ${missing.length} món. Hãy bảo Claude phân tích đủ các món.`)

  const loggedAll = (await getDayMeta(user.id, record.day))?.loggedAllMeals ?? false
  const completeness = !record.quick && loggedAll && payload.analysis.dayLooksComplete ? 'du' : 'chua_du'
  const details = payload.analysis.details && {
    ...payload.analysis.details,
    mealBreakdown: payload.analysis.details.mealBreakdown.filter((m) => sent.includes(m.entryId)),
  }
  const safe = applySafety({ ...payload.analysis, meals, details }, profile, completeness)
  // Mục bị sửa sau khi xuất sẽ được giữ lại, nên chưa cộng vào lần này (tránh đếm hai lần).
  const unchanged = entries.filter((e) => e.updatedAt <= record.createdAt)

  const totals: Totals = { ...(previous?.totals ?? { waterMl: 0, sleepHours: null, exerciseMin: 0 }) }
  for (const e of unchanged) {
    if (e.kind === 'water') totals.waterMl += e.ml
    if (e.kind === 'exercise') totals.exerciseMin += e.minutes
    if (e.kind === 'sleep') totals.sleepHours = sleepHours(e.bedTime, e.wakeTime)
  }

  const result: DayResult = {
    day: record.day,
    analyzedAt: new Date().toISOString(),
    model: payload.model,
    completeness,
    analysis: { ...safe.analysis, routine: applyRoutine(safe.analysis.routine, loadRoutine(user.id), addDays(record.day, 1)) },
    foodGroups: [...new Set(meals.flatMap((m) => m.foodGroups))] as FoodGroup[],
    totals,
    log: [...(previous?.log ?? []), ...unchanged.map(activityLine).filter((l): l is string => !!l)],
    protectedReasons: safe.protectedReasons,
    warnings: safe.warnings,
  }
  return { user, record, result }
}

/** Lưu kết quả, xác nhận đã ghi, rồi mới xóa ảnh và mục chờ. */
export async function commitResult({ user, record, result }: Awaited<ReturnType<typeof buildResult>>) {
  if (record.quick) {
    // Kiểm tra giữa ngày: chỉ lưu để xem, giữ nguyên ảnh và mục chờ.
    saveChecks(user.id, { [record.day]: result })
    saveExports(user.id, loadExports(user.id).filter((e) => e.exportId !== record.exportId))
    return [record.exportId]
  }
  // saveResults ném lỗi nếu đọc lại không khớp, khi đó không có gì bị xóa.
  saveResults(user.id, { ...loadResults(user.id), [record.day]: result })
  const exportedAt = record.createdAt
  const entries = await entriesFor(user.id, record.day)
  // Mục được sửa sau khi xuất thì giữ lại.
  await deleteEntries(entries.filter((e) => record.entryIds.includes(e.id) && e.updatedAt <= exportedAt).map((e) => e.id))
  const done = loadExports(user.id).filter((e) => e.day === record.day).map((e) => e.exportId)
  saveExports(user.id, loadExports(user.id).filter((e) => e.day !== record.day))
  const { [record.day]: _, ...checks } = loadChecks(user.id)
  saveChecks(user.id, checks)
  return done // các lần xuất đã xong, để dọn hộp thư
}
