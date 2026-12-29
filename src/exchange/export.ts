import { entryTime, randomHex } from '../domain/day'
import type { DayKey, Entry, ExportRecord } from '../domain/types'
import { entriesFor, getDayMeta, getPhoto } from '../storage/db'
import { loadExports, loadProfile, loadResults, loadRoutine, saveExports } from '../storage/local'
import { buildPrompt } from './prompt'

/** Vẽ số thứ tự lên ảnh để Claude biết ảnh nào của bữa nào. */
async function stamp(blob: Blob, label: string): Promise<Blob> {
  const image = await createImageBitmap(blob)
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(image, 0, 0)
  const size = Math.max(24, Math.round(image.width / 14))
  ctx.font = `bold ${size}px sans-serif`
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, ctx.measureText(label).width + size, size * 1.6)
  ctx.fillStyle = '#fff'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, size / 2, size * 0.8)
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Không xử lý được ảnh'))), 'image/jpeg', 0.85))
}

export async function prepareExport(userId: string, name: string, day: DayKey, quick = false) {
  const profile = loadProfile(userId)
  if (!profile) throw new Error('Chưa có hồ sơ.')
  const entries: Entry[] = (await entriesFor(userId, day)).sort((a, b) => entryTime(a).localeCompare(entryTime(b)))
  const files: File[] = []
  for (const e of entries) {
    if (e.kind !== 'meal' || !e.photoId) continue
    const photo = await getPhoto(e.photoId)
    if (!photo) throw new Error('Thiếu một ảnh. Hãy xóa món đó và chụp lại.')
    const n = files.length + 1
    files.push(new File([await stamp(photo.blob, `Ảnh ${n}`)], `anh-${n}.jpg`, { type: 'image/jpeg' }))
  }
  const record: ExportRecord = {
    exportId: randomHex(5), userId, day, entryIds: entries.map((e) => e.id), createdAt: new Date().toISOString(), ...(quick ? { quick } : {}),
  }
  const prompt = buildPrompt({
    name, exportId: record.exportId, day, quick, profile, routine: loadRoutine(userId), entries,
    loggedAll: (await getDayMeta(userId, day))?.loggedAllMeals ?? false, results: loadResults(userId),
  })
  return { record, prompt, files, entryCount: entries.length }
}

/** Ghi nhớ lần xuất, chỉ khi người dùng thật sự sao chép hoặc chia sẻ. */
export function rememberExport(record: ExportRecord) {
  const others = loadExports(record.userId).filter((e) => e.exportId !== record.exportId)
  saveExports(record.userId, [...others, record].slice(-20))
}
