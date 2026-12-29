import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUser } from '../app/hooks'
import { Icon } from '../components/Icon'
import { Banner, Chips, MultiChips, Segmented, Stepper, TagInput } from '../components/ui'
import { ALCOHOL_LABELS, BUDGET_LABELS, COFFEE_LABELS, DEPTH_LABELS, DIET_LABELS, JOB_LABELS, MEALS_LABELS, SMOKING_LABELS, SOURCE_LABELS } from '../domain/labels'
import type { ProfileDetail } from '../domain/types'
import { saveProfile } from '../storage/local'

const FOCUS = ['Cân nặng', 'Năng lượng', 'Giấc ngủ', 'Tiêu hóa', 'Tim mạch', 'Đường huyết', 'Xương khớp', 'Da, tóc', 'Cơ bắp', 'Trí nhớ']
const COMPLAINTS = ['Mệt mỏi', 'Khó ngủ', 'Táo bón', 'Đầy hơi', 'Ợ chua', 'Đau đầu', 'Chóng mặt', 'Chuột rút', 'Căng thẳng', 'Đau mỏi khớp']
const EMPTY: ProfileDetail = { depth: 'chi_tiet', focus: [], complaints: [], favorites: [], supplements: [], familyHistory: [], bloodPressure: '', bloodSugar: '', bloodLipid: '', note: '' }

export function DetailScreen() {
  const { user, profile } = useUser()
  const navigate = useNavigate()
  const [d, setD] = useState<ProfileDetail>({ ...EMPTY, ...profile!.detail })
  const [target, setTarget] = useState(String(d.targetWeightKg ?? ''))
  const [waist, setWaist] = useState(String(d.waistCm ?? ''))
  const [error, setError] = useState('')
  const set = (patch: Partial<ProfileDetail>) => setD((s) => ({ ...s, ...patch }))

  /** Chạm lại lựa chọn đang chọn để bỏ. */
  const choice = <K extends 'job' | 'dietStyle' | 'mealSource' | 'mealsPerDay' | 'budget' | 'coffee' | 'alcohol' | 'smoking'>(
    key: K, label: string, labels: Record<string, string>) => (
    <>
      <span className="field-label">{label}</span>
      <Chips label={label} value={d[key] ?? ''} options={Object.entries(labels)}
        onChange={(v) => set({ [key]: d[key] === v ? undefined : v } as Partial<ProfileDetail>)} />
    </>
  )
  const text = (key: 'bloodPressure' | 'bloodSugar' | 'bloodLipid', label: string, hint: string) => (
    <label className="field"><span className="field-label">{label}</span>
      <input className="input" maxLength={100} value={d[key]} placeholder={hint} onChange={(e) => set({ [key]: e.target.value })} />
    </label>
  )
  const positive = (v: string) => (Number(v) > 0 ? Number(v) : undefined)

  function save() {
    try {
      saveProfile(user!.id, { ...profile!, detail: { ...d, targetWeightKg: positive(target), waistCm: positive(waist), note: d.note.trim() }, updatedAt: new Date().toISOString() })
      navigate('/settings')
    } catch (e) { setError((e as Error).message) }
  }

  return (
    <>
      <button className="back" onClick={() => navigate('/settings')}><Icon name="back" />Cài đặt</button>
      <h1>Phân tích chuyên sâu</h1>
      <p className="muted">Mục nào cũng bỏ trống được. Điền càng đúng, gợi ý càng sát.</p>

      <h3>Mức phân tích</h3>
      <div className="card">
        <Segmented label="Mức phân tích" value={d.depth} options={DEPTH_LABELS} onChange={(depth) => set({ depth })} />
        <MultiChips label="Muốn tập trung vào" value={d.focus} options={FOCUS} onChange={(focus) => set({ focus })} />
        <MultiChips label="Triệu chứng hay gặp" value={d.complaints} options={COMPLAINTS} onChange={(complaints) => set({ complaints })} />
      </div>

      <h3>Cơ thể và chỉ số</h3>
      <div className="card">
        <Stepper label="Cân mong muốn" unit="kg" value={target} step={0.5} max={300} start={profile!.weightKg} onChange={setTarget} />
        <Stepper label="Vòng eo" unit="cm" value={waist} max={250} start={75} onChange={setWaist} />
        {text('bloodPressure', 'Huyết áp gần đây', '120/80')}
        {text('bloodSugar', 'Đường huyết gần đây', '5,6 mmol/L lúc đói')}
        {text('bloodLipid', 'Mỡ máu gần đây', 'cholesterol 5,2')}
        <TagInput label="Gia đình có bệnh" value={d.familyHistory} suggestions={['tiểu đường', 'tim mạch', 'cao huyết áp', 'đột quỵ']} onChange={(familyHistory) => set({ familyHistory })} />
      </div>

      <h3>Ăn uống</h3>
      <div className="card">
        {choice('dietStyle', 'Kiểu ăn', DIET_LABELS)}
        {choice('mealsPerDay', 'Số bữa thường ngày', MEALS_LABELS)}
        {choice('mealSource', 'Bữa ăn thường từ đâu', SOURCE_LABELS)}
        {choice('budget', 'Ngân sách', BUDGET_LABELS)}
        <TagInput label="Món thích" value={d.favorites} suggestions={['phở', 'cá kho', 'canh chua', 'trái cây']} onChange={(favorites) => set({ favorites })} />
        <TagInput label="Thực phẩm bổ sung đang dùng" value={d.supplements} suggestions={['vitamin D', 'canxi', 'omega-3', 'sắt']} onChange={(supplements) => set({ supplements })} />
      </div>

      <h3>Lối sống</h3>
      <div className="card">
        {choice('job', 'Công việc', JOB_LABELS)}
        {choice('coffee', 'Cà phê', COFFEE_LABELS)}
        {choice('alcohol', 'Rượu bia', ALCOHOL_LABELS)}
        {choice('smoking', 'Hút thuốc', SMOKING_LABELS)}
        <label className="field"><span className="field-label">Điều khác muốn Claude biết</span>
          <textarea className="input" rows={3} maxLength={1000} value={d.note} onChange={(e) => set({ note: e.target.value })} placeholder="Ví dụ: răng yếu, khó nhai đồ cứng" />
        </label>
      </div>
      {error && <Banner tone="error">{error}</Banner>}
      <button className="btn primary block" onClick={save}>Lưu</button>
    </>
  )
}
