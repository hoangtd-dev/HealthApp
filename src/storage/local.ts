import { randomHex } from '../domain/day'
import type { DayKey, DayResult, Device, ExportRecord, Profile, Routine, User } from '../domain/types'

export const DATA_VERSION = 1
const DEMO_FLAG = 'hd.demo'

export const isDemo = () => localStorage.getItem(DEMO_FLAG) === '1'
export const setDemo = (on: boolean) => (on ? localStorage.setItem(DEMO_FLAG, '1') : localStorage.removeItem(DEMO_FLAG))
/** Chế độ thử dùng khóa riêng, không đụng dữ liệu thật. */
export const prefix = () => (isDemo() ? 'hddemo.' : 'hd.')

const listeners = new Set<() => void>()
let revision = 0
export const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } }
export const getRevision = () => revision
export const notify = () => { revision++; listeners.forEach((l) => l()) }

function read<T>(name: string, fallback: T): T {
  const raw = localStorage.getItem(prefix() + name)
  if (raw === null) return fallback
  try { return JSON.parse(raw) as T } catch { return fallback }
}

export class StorageFullError extends Error {
  constructor() { super('Bộ nhớ trình duyệt đã đầy, chưa lưu được. Hãy sao lưu rồi giải phóng dung lượng.') }
}

function write(name: string, value: unknown) {
  const text = JSON.stringify(value)
  try {
    localStorage.setItem(prefix() + name, text)
    localStorage.setItem(prefix() + 'version', String(DATA_VERSION))
  } catch { throw new StorageFullError() }
  if (localStorage.getItem(prefix() + name) !== text) throw new StorageFullError()
  notify()
}

export const loadDevice = () => read<Device | null>('device', null)
export const saveDevice = (d: Device) => write('device', d)

export const newUser = (name: string): User => ({ id: randomHex(4), name: name.trim() || 'Tôi' })

export function addUser(name: string): User {
  const user = newUser(name)
  const device = loadDevice() ?? { inboxCode: randomHex(16), activeUserId: user.id, users: [] }
  saveDevice({ ...device, activeUserId: user.id, users: [...device.users, user] })
  return user
}

export const loadProfile = (uid: string) => read<Profile | null>(`u.${uid}.profile`, null)
export const saveProfile = (uid: string, p: Profile) => write(`u.${uid}.profile`, p)
export const loadRoutine = (uid: string) => read<Routine | null>(`u.${uid}.routine`, null)
export const saveRoutine = (uid: string, r: Routine) => write(`u.${uid}.routine`, r)
export const loadResults = (uid: string) => read<Record<DayKey, DayResult>>(`u.${uid}.results`, {})
export const saveResults = (uid: string, r: Record<DayKey, DayResult>) => write(`u.${uid}.results`, r)
export const loadExports = (uid: string) => read<ExportRecord[]>(`u.${uid}.exports`, [])
export const saveExports = (uid: string, e: ExportRecord[]) => write(`u.${uid}.exports`, e)

/** Kết quả kiểm tra giữa ngày, bị thay bằng kết quả cuối ngày. */
export const loadChecks = (uid: string) => read<Record<DayKey, DayResult>>(`u.${uid}.checks`, {})
export const saveChecks = (uid: string, r: Record<DayKey, DayResult>) => write(`u.${uid}.checks`, r)

export function removeUserData(uid: string) {
  for (const name of ['profile', 'routine', 'results', 'exports', 'checks']) localStorage.removeItem(`${prefix()}u.${uid}.${name}`)
  notify()
}

export function clearLocal() {
  const p = prefix()
  Object.keys(localStorage).filter((k) => k.startsWith(p) && k !== DEMO_FLAG).forEach((k) => localStorage.removeItem(k))
  notify()
}
