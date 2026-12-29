import type { AiAnalysis, FoodGroup } from '../../shared/schema.js'
export type { AiAnalysis, FoodGroup }

export type DayKey = string // 'YYYY-MM-DD' theo giờ máy

export interface Profile {
  age: number
  sex: 'nam' | 'nu'
  heightCm: number
  weightKg: number
  activityLevel: 'it' | 'nhe' | 'vua' | 'nhieu'
  goal: 'giu_can' | 'giam_can' | 'tang_can' | 'an_lanh_manh'
  allergies: string[]
  dislikes: string[]
  conditions: string[]
  medications: string[]
  pregnancy: 'khong' | 'mang_thai' | 'cho_con_bu'
  eatingDisorderHistory: boolean
  updatedAt: string
}

export interface RoutineItem {
  id: string
  kind: 'thuc_day' | 'di_ngu' | 'tam' | 'an' | 'lam_viec_hoc' | 'van_dong' | 'khac'
  label: string
  start: string
  end?: string
  days: 'hang_ngay' | 'ngay_thuong' | 'cuoi_tuan'
  fixed: boolean
}
export interface Routine { items: RoutineItem[]; note: string; updatedAt: string }

export interface User { id: string; name: string }
export interface Device { inboxCode: string; activeUserId: string; users: User[] }

export type EntryData =
  | { kind: 'meal'; photoId?: string; note: string }
  | { kind: 'water'; ml: number }
  | { kind: 'sleep'; bedTime: string; wakeTime: string; quality?: 'kem' | 'thuong' | 'tot' }
  | { kind: 'habit'; label: string; time: string }
  | { kind: 'exercise'; name: string; minutes: number; intensity: 'nhe' | 'vua' | 'manh' }

export type Entry = { id: string; userId: string; day: DayKey; createdAt: string; updatedAt: string } & EntryData

export interface Photo { id: string; userId: string; blob: Blob; width: number; height: number }
export interface DayMeta { userId: string; day: DayKey; loggedAllMeals: boolean }

export interface ExportRecord {
  exportId: string
  userId: string
  day: DayKey
  entryIds: string[]
  createdAt: string
}

export interface Totals { waterMl: number; sleepHours: number | null; exerciseMin: number }

export interface DayResult {
  day: DayKey
  analyzedAt: string
  model: string
  completeness: 'du' | 'chua_du'
  analysis: AiAnalysis
  foodGroups: FoodGroup[]
  totals: Totals
  log: string[] // ghi chú hoạt động dạng chữ, dùng khi phân tích lại
  protectedReasons: string[]
  warnings: string[]
}
