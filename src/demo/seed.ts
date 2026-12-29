import { addDays, dayKey, randomHex } from '../domain/day'
import type { DayResult, Profile } from '../domain/types'
import { addEntry, clearDb } from '../storage/db'
import { addUser, clearLocal, saveProfile, saveResults, saveRoutine, setDemo } from '../storage/local'
import { fakeAnalysis } from './fake'

function picture(label: string, color: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 800
  canvas.height = 600
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 800, 600)
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.arc(400, 300, 220, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#333'
  ctx.font = '48px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(label, 400, 316)
  return new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), 'image/jpeg', 0.8))
}

export async function seedDemo() {
  setDemo(true)
  await clearDb()
  clearLocal()
  const me = addUser('Tôi (mẫu)')
  const mom = addUser('Mẹ (mẫu)')
  for (const [user, age, sex] of [[me, 30, 'nam'], [mom, 58, 'nu']] as const) {
    const profile: Profile = {
      age, sex, heightCm: sex === 'nam' ? 170 : 155, weightKg: sex === 'nam' ? 68 : 56, activityLevel: 'nhe', goal: 'an_lanh_manh',
      allergies: sex === 'nu' ? ['tôm'] : [], dislikes: [], conditions: sex === 'nu' ? ['cao huyết áp'] : [], medications: [],
      pregnancy: 'khong', eatingDisorderHistory: false, updatedAt: new Date().toISOString(),
    }
    saveProfile(user.id, profile)
    saveRoutine(user.id, { note: '', updatedAt: new Date().toISOString(), items: [
      { id: randomHex(4), kind: 'thuc_day', label: 'Thức dậy', start: '06:30', days: 'hang_ngay', fixed: false },
      { id: randomHex(4), kind: 'di_ngu', label: 'Đi ngủ', start: '22:30', days: 'hang_ngay', fixed: false },
    ] })
    const results: Record<string, DayResult> = {}
    for (let n = 6; n >= 1; n--) {
      const day = addDays(dayKey(), -n)
      results[day] = {
        day, analyzedAt: new Date().toISOString(), model: 'dữ liệu mẫu', completeness: 'du',
        analysis: fakeAnalysis([randomHex(4), randomHex(4)]), foodGroups: ['tinh_bot', 'thit_do', 'rau'],
        totals: { waterMl: 1200 + n * 100, sleepHours: 6 + (n % 3) * 0.5, exerciseMin: (n % 4) * 15 },
        log: [], protectedReasons: [], warnings: [],
      }
    }
    saveResults(user.id, results)
  }
  for (const [label, note, color] of [['Phở bò', '1 tô vừa', '#c2703d'], ['Cơm trưa', 'cơm, thịt kho, canh', '#4c8c5a']]) {
    await addEntry(mom.id, dayKey(), { kind: 'meal', note }, { blob: await picture(label, color), width: 800, height: 600 })
  }
  await addEntry(mom.id, dayKey(), { kind: 'water', ml: 500 })
  location.hash = '#/'
  location.reload()
}
