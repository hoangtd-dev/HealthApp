import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUser } from '../app/hooks'
import { Icon } from '../components/Icon'
import { Banner, OptionCards, Segmented, Stepper, Switch, TagInput } from '../components/ui'
import { seedDemo } from '../demo/seed'
import { ACTIVITY_LABELS, GOAL_LABELS, PREGNANCY_LABELS } from '../domain/labels'
import type { Profile } from '../domain/types'
import { addUser, loadProfile, removeUserData, saveDevice, saveProfile } from '../storage/local'

const SEX = { nu: 'Nữ', nam: 'Nam' }
const STEPS = ['Bạn là ai?', 'Sinh hoạt và mục tiêu', 'Sức khỏe và khẩu vị']

/** wizard: chia 3 bước khi thiết lập lần đầu; khi sửa thì hiện cả trên một trang. */
function ProfileForm({ initial, name: initialName, wizard, onSave, firstStepExtra }: {
  initial: Profile | null; name: string; wizard: boolean; onSave: (name: string, p: Profile) => void; firstStepExtra?: ReactNode
}) {
  const [step, setStep] = useState(0)
  const [error, setError] = useState('')
  const [f, setF] = useState({
    name: initialName, sex: initial?.sex ?? ('nu' as Profile['sex']),
    age: String(initial?.age ?? ''), heightCm: String(initial?.heightCm ?? ''), weightKg: String(initial?.weightKg ?? ''),
    activityLevel: initial?.activityLevel ?? ('nhe' as Profile['activityLevel']), goal: initial?.goal ?? ('an_lanh_manh' as Profile['goal']),
    allergies: initial?.allergies ?? [], dislikes: initial?.dislikes ?? [], conditions: initial?.conditions ?? [], medications: initial?.medications ?? [],
    pregnancy: initial?.pregnancy ?? ('khong' as Profile['pregnancy']), ed: initial?.eatingDisorderHistory ?? false,
  })
  const set = (patch: Partial<typeof f>) => { setF((s) => ({ ...s, ...patch })); setError('') }

  function basicsError() {
    const within = (v: string, min: number, max: number) => v !== '' && Number(v) >= min && Number(v) <= max
    if (!f.name.trim()) return 'Bạn chưa nhập tên.'
    if (!within(f.age, 5, 110)) return 'Tuổi cần từ 5 đến 110.'
    if (!within(f.heightCm, 80, 230)) return 'Chiều cao cần từ 80 đến 230 cm.'
    if (!within(f.weightKg, 15, 300)) return 'Cân nặng cần từ 15 đến 300 kg.'
    return ''
  }
  function submit() {
    const problem = basicsError()
    if (problem) { setError(problem); setStep(0); return }
    if (wizard && step < 2) { setStep(step + 1); window.scrollTo(0, 0); return }
    try {
      onSave(f.name.trim(), {
        detail: initial?.detail,
        age: Number(f.age), sex: f.sex, heightCm: Number(f.heightCm), weightKg: Number(f.weightKg),
        activityLevel: f.activityLevel, goal: f.goal, allergies: f.allergies, dislikes: f.dislikes,
        conditions: f.conditions, medications: f.medications, pregnancy: f.sex === 'nu' ? f.pregnancy : 'khong',
        eatingDisorderHistory: f.ed, updatedAt: new Date().toISOString(),
      })
    } catch (e) { setError((e as Error).message) }
  }
  const show = (n: number) => !wizard || step === n

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit() }} noValidate>
      {wizard && <>
        <div className="progress" aria-label={`Bước ${step + 1} trên 3`}>{STEPS.map((s, i) => <span key={s} className={i <= step ? 'on' : ''} />)}</div>
        <h3>{STEPS[step]}</h3>
      </>}
      {show(0) && (
        <div className="card">
          <label className="field"><span className="field-label">Tên gọi</span>
            <input className="input" name="name" maxLength={60} value={f.name} placeholder="Ví dụ: Mẹ" autoComplete="off" onChange={(e) => set({ name: e.target.value })} />
          </label>
          <Segmented label="Giới tính" value={f.sex} options={SEX} onChange={(sex) => set({ sex })} />
          <Stepper label="Tuổi" unit="tuổi" value={f.age} min={5} max={110} start={30} onChange={(age) => set({ age })} />
          <Stepper label="Chiều cao" unit="cm" value={f.heightCm} min={80} max={230} start={160} onChange={(heightCm) => set({ heightCm })} />
          <Stepper label="Cân nặng" unit="kg" value={f.weightKg} step={0.5} min={15} max={300} start={55} onChange={(weightKg) => set({ weightKg })} />
        </div>
      )}
      {show(1) && (
        <div className="card">
          <span className="field-label">Mức vận động</span>
          <OptionCards label="Mức vận động" value={f.activityLevel} options={ACTIVITY_LABELS} onChange={(activityLevel) => set({ activityLevel })} />
          <span className="field-label">Mục tiêu</span>
          <OptionCards label="Mục tiêu" value={f.goal} options={GOAL_LABELS} onChange={(goal) => set({ goal })} />
        </div>
      )}
      {show(2) && (
        <div className="card">
          <TagInput label="Dị ứng" value={f.allergies} suggestions={['tôm', 'hải sản', 'đậu phộng', 'sữa', 'trứng']} onChange={(allergies) => set({ allergies })} />
          <TagInput label="Món không thích" value={f.dislikes} suggestions={['khổ qua', 'rau mùi', 'nội tạng']} onChange={(dislikes) => set({ dislikes })} />
          <TagInput label="Bệnh nền" value={f.conditions} suggestions={['tiểu đường', 'cao huyết áp', 'mỡ máu', 'dạ dày', 'gút']} onChange={(conditions) => set({ conditions })} />
          <TagInput label="Thuốc đang dùng" value={f.medications} suggestions={[]} onChange={(medications) => set({ medications })} />
          {f.sex === 'nu' && <>
            <span className="field-label">Mang thai / cho con bú</span>
            <Segmented label="Mang thai / cho con bú" value={f.pregnancy} options={{ ...PREGNANCY_LABELS, mang_thai: 'Mang thai', cho_con_bu: 'Cho con bú' }} onChange={(pregnancy) => set({ pregnancy })} />
          </>}
          <Switch label="Rối loạn ăn uống" hint="Từng hoặc đang gặp phải" checked={f.ed} onChange={(ed) => set({ ed })} />
        </div>
      )}
      {error && <Banner tone="error">{error}</Banner>}
      <button className="btn primary block">{wizard && step < 2 ? 'Tiếp tục' : 'Lưu hồ sơ'}</button>
      {wizard && step > 0 && <button type="button" className="btn ghost block" onClick={() => setStep(step - 1)}>Quay lại</button>}
      {step === 0 && firstStepExtra}
    </form>
  )
}

export function Onboarding() {
  const { device, user } = useUser()
  const navigate = useNavigate()
  const other = device?.users.find((u) => u.id !== user?.id && loadProfile(u.id))
  return (
    <>
      {other && (
        <button className="back" onClick={() => {
          removeUserData(user!.id)
          saveDevice({ ...device!, activeUserId: other.id, users: device!.users.filter((u) => u.id !== user!.id) })
          navigate('/settings')
        }}><Icon name="back" />Hủy, quay lại {other.name}</button>
      )}
      <h1>Chào bạn 👋</h1>
      <p className="muted">Ba bước ngắn để gợi ý hợp với bạn. Dữ liệu được lưu trên máy này.</p>
      <ProfileForm initial={null} name={user?.name ?? ''} wizard
        firstStepExtra={!user && <button type="button" className="btn ghost block" onClick={() => void seedDemo()}>Dùng thử với dữ liệu mẫu</button>}
        onSave={(name, p) => {
        const id = user?.id ?? addUser(name).id
        saveProfile(id, p)
        navigate('/settings/routine')
      }} />
    </>
  )
}

export function ProfileScreen() {
  const { device, user, profile } = useUser()
  const navigate = useNavigate()
  return (
    <>
      <button className="back" onClick={() => navigate('/settings')}><Icon name="back" />Cài đặt</button>
      <h1>Hồ sơ</h1>
      <ProfileForm initial={profile} name={user!.name} wizard={false} onSave={(name, p) => {
        saveProfile(user!.id, p)
        saveDevice({ ...device!, users: device!.users.map((u) => (u.id === user!.id ? { ...u, name } : u)) })
        navigate('/settings')
      }} />
    </>
  )
}
