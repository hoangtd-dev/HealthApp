import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeAnalysis } from '../src/demo/fake'
import { buildResult, commitResult, parsePasted } from '../src/exchange/import'
import { buildPrompt } from '../src/exchange/prompt'
import { buildBackup, parseBackup, restoreBackup } from '../src/storage/backup'
import { addEntry, allPhotos, clearDb, entriesFor, updateEntry } from '../src/storage/db'
import { addUser, clearLocal, loadChecks, loadDevice, loadExports, loadProfile, loadResults, saveExports, saveProfile } from '../src/storage/local'
import { assess, dailyLimits, weeklyExcess } from '../src/domain/limits'
import type { DayResult, Profile } from '../src/domain/types'

const data = new Map<string, string>()
let full = false
globalThis.localStorage = new Proxy({
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => { if (full) throw new Error('quota'); data.set(k, v) },
  removeItem: (k: string) => { data.delete(k) },
} as Storage, { ownKeys: () => [...data.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) })

const DAY = '2026-12-29'
const profile: Profile = {
  age: 55, sex: 'nu', heightCm: 155, weightKg: 56, activityLevel: 'nhe', goal: 'an_lanh_manh', allergies: ['tôm'], dislikes: [],
  conditions: [], medications: [], pregnancy: 'khong', eatingDisorderHistory: false, updatedAt: '',
}

async function setup() {
  const me = addUser('Tôi')
  const mom = addUser('Mẹ')
  saveProfile(me.id, profile)
  saveProfile(mom.id, profile)
  const meal = await addEntry(mom.id, DAY, { kind: 'meal', note: 'phở' }, { blob: new Blob(['x'], { type: 'image/jpeg' }), width: 1, height: 1 })
  const water = await addEntry(mom.id, DAY, { kind: 'water', ml: 500 })
  const mine = await addEntry(me.id, DAY, { kind: 'meal', note: 'của tôi' })
  const record = { exportId: 'abc123', userId: mom.id, day: DAY, entryIds: [meal.id, water.id], createdAt: new Date().toISOString() }
  saveExports(mom.id, [record])
  const payload = { exportId: 'abc123', day: DAY, model: 'claude', analysis: fakeAnalysis([meal.id]) }
  return { me, mom, meal, water, mine, record, payload }
}

beforeEach(async () => { data.clear(); await clearDb(); clearLocal() })

describe('nhận kết quả', () => {
  it('lưu đúng người rồi mới xóa ảnh, không đụng người khác', async () => {
    const { me, mom, mine, payload } = await setup()
    const preview = await buildResult(parsePasted('Đây là kết quả:\n```json\n' + JSON.stringify(payload) + '\n```'))
    expect(await allPhotos(mom.id)).toHaveLength(1) // xem trước chưa xóa gì
    await commitResult(preview)
    expect(loadResults(mom.id)[DAY].totals.waterMl).toBe(500)
    expect(await allPhotos(mom.id)).toHaveLength(0)
    expect(await entriesFor(mom.id, DAY)).toHaveLength(0)
    expect(loadExports(mom.id)).toHaveLength(0)
    expect(loadResults(me.id)).toEqual({})
    expect((await entriesFor(me.id, DAY))[0].id).toBe(mine.id)
  })

  it('không lưu được thì giữ nguyên ảnh', async () => {
    const { mom, payload } = await setup()
    const preview = await buildResult(payload)
    full = true
    await expect(commitResult(preview)).rejects.toThrow('đầy')
    full = false
    expect(await allPhotos(mom.id)).toHaveLength(1)
  })

  it('giữ lại mục được sửa hoặc thêm sau khi xuất', async () => {
    const { mom, water, payload } = await setup()
    await new Promise((r) => setTimeout(r, 5))
    await updateEntry({ ...water, kind: 'water', ml: 900 })
    await addEntry(mom.id, DAY, { kind: 'water', ml: 100 })
    await commitResult(await buildResult(payload))
    expect(await entriesFor(mom.id, DAY)).toHaveLength(2)
  })

  it('từ chối kết quả bỏ sót món, sai ngày, sai mã', async () => {
    const { payload } = await setup()
    await expect(buildResult({ ...payload, analysis: fakeAnalysis([]) })).rejects.toThrow('bỏ sót')
    await expect(buildResult({ ...payload, day: '2026-12-28' })).rejects.toThrow('khác ngày')
    await expect(buildResult({ ...payload, exportId: 'zzz999' })).rejects.toThrow('không khớp')
    expect(() => parsePasted('{"exportId":')).toThrow()
  })

  it('phân tích lại thì cộng dồn và phải giữ món cũ', async () => {
    const { mom, meal, payload } = await setup()
    await commitResult(await buildResult(payload))
    const extra = await addEntry(mom.id, DAY, { kind: 'meal', note: 'chè' })
    const water = await addEntry(mom.id, DAY, { kind: 'water', ml: 200 })
    saveExports(mom.id, [{ exportId: 'def456', userId: mom.id, day: DAY, entryIds: [extra.id, water.id], createdAt: new Date().toISOString() }])
    const again = { ...payload, exportId: 'def456' }
    await expect(buildResult({ ...again, analysis: fakeAnalysis([extra.id]) })).rejects.toThrow('bỏ sót')
    const preview = await buildResult({ ...again, analysis: fakeAnalysis([meal.id, extra.id]) })
    expect(preview.result.totals.waterMl).toBe(700)
    expect(preview.result.analysis.meals).toHaveLength(2)
  })

  it('lời nhắc có mã xuất, món ăn và không lẫn người khác', async () => {
    const { mom } = await setup()
    const prompt = buildPrompt({ name: 'Mẹ', exportId: 'abc123', day: DAY, profile, routine: null, entries: await entriesFor(mom.id, DAY), loggedAll: false, results: {} })
    expect(prompt).toContain('exportId="abc123"')
    expect(prompt).toContain('phở')
    expect(prompt).not.toContain('của tôi')
  })
})

describe('sao lưu', () => {
  it('không chứa mã bí mật và khôi phục được ảnh', async () => {
    const { mom } = await setup()
    const code = loadDevice()!.inboxCode
    const text = JSON.stringify(await buildBackup())
    expect(text).not.toContain(code)
    await clearDb()
    clearLocal()
    await restoreBackup(parseBackup(text))
    expect(loadProfile(mom.id)?.age).toBe(55)
    expect(await allPhotos(mom.id)).toHaveLength(1)
    expect(() => parseBackup('{"app":"khac"}')).toThrow()
  })
})

describe('giờ tùy chỉnh và thông tin chuyên sâu', () => {
  const detail = {
    depth: 'chi_tiet' as const, focus: ['Giấc ngủ'], complaints: ['Táo bón'], targetWeightKg: 50, favorites: ['phở'], supplements: [],
    familyHistory: [], bloodPressure: '130/85', bloodSugar: '', bloodLipid: '', note: '',
  }
  const details = {
    mealBreakdown: [] as { entryId: string; kcal: { min: number; max: number }; proteinG: { min: number; max: number }; note: string }[],
    nutrients: [{ name: 'chat_xo' as const, level: 'thap' as const, note: 'Ít rau.' }, { name: 'muoi' as const, level: 'cao' as const, note: 'Nước phở mặn.' }],
    lifestyle: { mealTiming: 'Ăn tối muộn.', sleep: null, water: null, activity: null }, focusNotes: [],
  }

  it('lời nhắc dùng giờ đã chọn và thông tin đã điền; chế độ bảo vệ giấu cân mục tiêu', async () => {
    const { mom } = await setup()
    await addEntry(mom.id, DAY, { kind: 'water', ml: 111 }, undefined, '05:45')
    const input = { name: 'Mẹ', exportId: 'abc123', day: DAY, routine: null, entries: await entriesFor(mom.id, DAY), loggedAll: false, results: {} }
    const prompt = buildPrompt({ ...input, profile: { ...profile, detail } })
    expect(prompt).toContain('05:45 uống 111 ml')
    expect(prompt).toContain('Táo bón')
    expect(prompt).toContain('130/85')
    expect(prompt).toContain('Cân nặng mong muốn: 50 kg')
    expect(buildPrompt({ ...input, profile: { ...profile, age: 16, detail } })).not.toContain('Cân nặng mong muốn')
  })

  it('giữ phân tích sâu, ẩn "thấp" khi ngày chưa đủ, và sao lưu không làm mất', async () => {
    const { mom, meal, payload } = await setup()
    saveProfile(mom.id, { ...profile, detail })
    details.mealBreakdown = [{ entryId: meal.id, kcal: { min: 300, max: 500 }, proteinG: { min: 15, max: 25 }, note: 'Ổn.' }]
    const preview = await buildResult(parsePasted(JSON.stringify({ ...payload, analysis: { ...payload.analysis, details } })))
    expect(preview.result.analysis.details?.mealBreakdown).toHaveLength(1)
    expect(preview.result.analysis.details?.nutrients.map((n) => n.name)).toEqual(['muoi'])
    await commitResult(preview)
    const text = JSON.stringify(await buildBackup())
    await restoreBackup(parseBackup(text))
    expect(loadProfile(mom.id)?.detail?.bloodPressure).toBe('130/85')
    expect(loadResults(mom.id)[DAY].analysis.details?.lifestyle.mealTiming).toBe('Ăn tối muộn.')
  })

  it('mục sửa sau khi xuất không bị cộng hai lần', async () => {
    const { water, payload } = await setup()
    await new Promise((r) => setTimeout(r, 5))
    await updateEntry({ ...water, at: '09:00' })
    expect((await buildResult(payload)).result.totals.waterMl).toBe(0)
  })
})

describe('cảnh báo lượng nạp và kiểm tra giữa ngày', () => {
  it('mức tham khảo theo hồ sơ', () => {
    const limit = (p: Profile, key: string) => dailyLimits(p).find((l) => l.key === key)?.limit
    expect(limit(profile, 'sodiumMg')).toBe(2000)
    expect(limit({ ...profile, conditions: ['cao huyết áp'] }, 'sodiumMg')).toBe(1500)
    expect(limit({ ...profile, conditions: ['tiểu đường'] }, 'sugarG')!).toBeLessThan(limit(profile, 'sugarG')!)
    expect(limit({ ...profile, pregnancy: 'mang_thai' }, 'caffeineMg')).toBe(200)
    expect(limit({ ...profile, age: 15, weightKg: 50 }, 'caffeineMg')).toBe(150)
    expect(limit({ ...profile, age: 15 }, 'sugarG')).toBeUndefined()
    expect(dailyLimits({ ...profile, eatingDisorderHistory: true })).toEqual([])
  })
  it('báo vượt và tổng hợp theo tuần', () => {
    const list = assess(fakeAnalysis(['a']), profile)
    expect(list.find((a) => a.key === 'sodiumMg')).toMatchObject({ status: 'over', sources: ['nước phở', 'thịt kho'] })
    expect(list.find((a) => a.key === 'caffeineMg')?.status).toBe('ok')
    const day = { analysis: fakeAnalysis(['a']) } as DayResult
    expect(weeklyExcess([day, day], profile)[0]).toMatchObject({ key: 'sodiumMg', days: 2 })
  })
  it('kiểm tra giữa ngày giữ nguyên ảnh, phân tích cuối ngày mới xóa', async () => {
    const { mom, record, payload } = await setup()
    saveExports(mom.id, [{ ...record, quick: true }])
    const quick = await buildResult(payload)
    expect(quick.result.completeness).toBe('chua_du')
    await commitResult(quick)
    expect(await allPhotos(mom.id)).toHaveLength(1)
    expect(await entriesFor(mom.id, DAY)).toHaveLength(2)
    expect(loadResults(mom.id)).toEqual({})
    expect(loadChecks(mom.id)[DAY]).toBeDefined()

    saveExports(mom.id, [{ ...record, exportId: 'full01', createdAt: new Date().toISOString() }])
    await commitResult(await buildResult({ ...payload, exportId: 'full01' }))
    expect(await allPhotos(mom.id)).toHaveLength(0)
    expect(loadResults(mom.id)[DAY].totals.waterMl).toBe(500) // không bị cộng hai lần
    expect(loadChecks(mom.id)[DAY]).toBeUndefined()
  })
  it('sao lưu giữ cờ kiểm tra giữa ngày', async () => {
    const { mom, record } = await setup()
    saveExports(mom.id, [{ ...record, quick: true }])
    await restoreBackup(parseBackup(JSON.stringify(await buildBackup())))
    expect(loadExports(mom.id)[0].quick).toBe(true)
  })
})
