import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUser } from '../app/hooks'
import { seedDemo } from '../demo/seed'
import { ACTIVITY_LABELS, GOAL_LABELS, PREGNANCY_LABELS } from '../domain/labels'
import type { Profile } from '../domain/types'
import { addUser, loadProfile, removeUserData, saveDevice, saveProfile } from '../storage/local'

const split = (s: string) => s.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean)
const options = (o: Record<string, string>) => Object.entries(o).map(([v, l]) => <option key={v} value={v}>{l}</option>)

function ProfileForm({ initial, name, onSave }: { initial: Profile | null; name: string; onSave: (name: string, p: Profile) => void }) {
  const [error, setError] = useState('')
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const text = (k: string) => String(f.get(k) ?? '')
    try {
      onSave(text('name'), {
        age: Number(text('age')), sex: text('sex') as Profile['sex'],
        heightCm: Number(text('heightCm')), weightKg: Number(text('weightKg')),
        activityLevel: text('activityLevel') as Profile['activityLevel'], goal: text('goal') as Profile['goal'],
        allergies: split(text('allergies')), dislikes: split(text('dislikes')),
        conditions: split(text('conditions')), medications: split(text('medications')),
        pregnancy: text('sex') === 'nu' ? text('pregnancy') as Profile['pregnancy'] : 'khong',
        eatingDisorderHistory: f.has('ed'), updatedAt: new Date().toISOString(),
      })
    } catch (err) { setError((err as Error).message) }
  }
  const area = (key: 'allergies' | 'dislikes' | 'conditions' | 'medications', label: string, hint: string) => (
    <label className="field">{label}
      <input name={key} defaultValue={initial?.[key].join(', ')} placeholder={hint} />
    </label>
  )
  return (
    <form onSubmit={submit}>
      <div className="card">
        <label className="field">Tên gọi<input name="name" required maxLength={60} defaultValue={name} placeholder="Ví dụ: Mẹ" /></label>
        <div className="row">
          <label className="field grow">Tuổi<input name="age" type="number" inputMode="numeric" required min={5} max={110} defaultValue={initial?.age} /></label>
          <label className="field grow">Giới tính
            <select name="sex" defaultValue={initial?.sex ?? 'nu'}><option value="nu">Nữ</option><option value="nam">Nam</option></select>
          </label>
        </div>
        <div className="row">
          <label className="field grow">Cao (cm)<input name="heightCm" type="number" inputMode="decimal" required min={80} max={230} step="any" defaultValue={initial?.heightCm} /></label>
          <label className="field grow">Nặng (kg)<input name="weightKg" type="number" inputMode="decimal" required min={15} max={300} step="any" defaultValue={initial?.weightKg} /></label>
        </div>
        <label className="field">Mức vận động<select name="activityLevel" defaultValue={initial?.activityLevel ?? 'nhe'}>{options(ACTIVITY_LABELS)}</select></label>
        <label className="field">Mục tiêu<select name="goal" defaultValue={initial?.goal ?? 'an_lanh_manh'}>{options(GOAL_LABELS)}</select></label>
      </div>
      <div className="card">
        <p className="muted">Ngăn cách bằng dấu phẩy. Để trống nếu không có.</p>
        {area('allergies', 'Dị ứng', 'tôm, đậu phộng')}
        {area('dislikes', 'Món không thích', 'khổ qua')}
        {area('conditions', 'Bệnh nền', 'tiểu đường, cao huyết áp')}
        {area('medications', 'Thuốc đang dùng', 'metformin')}
        <label className="field">Mang thai / cho con bú (chỉ áp dụng cho nữ)
          <select name="pregnancy" defaultValue={initial?.pregnancy ?? 'khong'}>{options(PREGNANCY_LABELS)}</select>
        </label>
        <label className="check"><input type="checkbox" name="ed" defaultChecked={initial?.eatingDisorderHistory} />
          Từng hoặc đang bị rối loạn ăn uống</label>
      </div>
      {error && <div className="card error">{error}</div>}
      <button className="primary block">Lưu hồ sơ</button>
    </form>
  )
}

export function Onboarding() {
  const { device, user } = useUser()
  const navigate = useNavigate()
  const other = device?.users.find((u) => u.id !== user?.id && loadProfile(u.id))
  return (
    <>
      <h1>Chào bạn</h1>
      {other && (
        <button className="block" onClick={() => {
          removeUserData(user!.id)
          saveDevice({ ...device!, activeUserId: other.id, users: device!.users.filter((u) => u.id !== user!.id) })
          navigate('/settings')
        }}>Hủy, quay lại {other.name}</button>
      )}
      <p>Điền vài thông tin để gợi ý phù hợp hơn. Dữ liệu được lưu trên máy này.</p>
      <ProfileForm initial={null} name={user?.name ?? ''} onSave={(name, p) => {
        const id = user?.id ?? addUser(name).id
        saveProfile(id, p)
        navigate('/settings/routine')
      }} />
      {!user && <button className="block" onClick={() => void seedDemo()}>Dùng thử với dữ liệu mẫu</button>}
    </>
  )
}

export function ProfileScreen() {
  const { device, user, profile } = useUser()
  const navigate = useNavigate()
  return (
    <>
      <h1>Hồ sơ</h1>
      <ProfileForm initial={profile} name={user!.name} onSave={(name, p) => {
        saveProfile(user!.id, p)
        saveDevice({ ...device!, users: device!.users.map((u) => (u.id === user!.id ? { ...u, name } : u)) })
        navigate('/settings')
      }} />
    </>
  )
}
