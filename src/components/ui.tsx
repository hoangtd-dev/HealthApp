import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

/** Bảng trượt từ dưới lên, dùng <dialog> để giữ focus và đóng bằng Esc. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} className="sheet" aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="sheet-body">
        <div className="grabber" />
        <div className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Đóng" onClick={onClose}><Icon name="x" /></button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

// Hộp xác nhận thay cho confirm() mặc định của trình duyệt.
interface Question { title: string; body?: string; ok: string; danger?: boolean; resolve: (yes: boolean) => void }
let question: Question | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function ask(q: Omit<Question, 'resolve'>) {
  question?.resolve(false)
  return new Promise<boolean>((resolve) => { question = { ...q, resolve }; emit() })
}

export function ConfirmHost() {
  const q = useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l) } }, () => question)
  if (!q) return null
  const answer = (yes: boolean) => { question = null; emit(); q.resolve(yes) }
  return (
    <Sheet title={q.title} onClose={() => answer(false)}>
      {q.body && <p className="muted">{q.body}</p>}
      <button className={`btn block ${q.danger ? 'danger-solid' : 'primary'}`} onClick={() => answer(true)}>{q.ok}</button>
      <button className="btn block ghost" onClick={() => answer(false)}>Hủy</button>
    </Sheet>
  )
}

type Options<T> = Record<string, string> & { [K in T & string]: string }

export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: Options<T>; onChange: (v: T) => void
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {Object.entries(options).map(([v, text]) => (
        <button type="button" role="radio" aria-checked={v === value} key={v} onClick={() => onChange(v as T)}>{text}</button>
      ))}
    </div>
  )
}

export function Chips({ label, value, options, onChange }: {
  label: string; value: string; options: (string | [string, string])[]; onChange: (v: string) => void
}) {
  return (
    <div className="chips" role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const [v, text] = typeof o === 'string' ? [o, o] : o
        return <button type="button" role="radio" aria-checked={v === value} className="chip" key={v} onClick={() => onChange(v)}>{text}</button>
      })}
    </div>
  )
}

export function MultiChips({ label, value, options, onChange }: {
  label: string; value: string[]; options: string[]; onChange: (v: string[]) => void
}) {
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="chips" role="group" aria-label={label}>
        {options.map((o) => (
          <button type="button" className="chip" aria-pressed={value.includes(o)} key={o}
            onClick={() => onChange(value.includes(o) ? value.filter((v) => v !== o) : [...value, o])}>{o}</button>
        ))}
      </div>
    </div>
  )
}

export function OptionCards<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: Options<T>; onChange: (v: T) => void
}) {
  return (
    <div className="options" role="radiogroup" aria-label={label}>
      {Object.entries(options).map(([v, text]) => (
        <button type="button" role="radio" aria-checked={v === value} className="option" key={v} onClick={() => onChange(v as T)}>
          <span>{text}</span><span className="tick">{v === value && <Icon name="check" size={18} />}</span>
        </button>
      ))}
    </div>
  )
}

/** Số có nút − và +, vẫn gõ được. Chuỗi rỗng nghĩa là chưa nhập. */
export function Stepper({ label, unit, value, step = 1, min = 0, max, start, onChange }: {
  label: string; unit: string; value: string; step?: number; min?: number; max: number; start: number; onChange: (v: string) => void
}) {
  const bump = (by: number) => onChange(String(Math.min(max, Math.max(min, value === '' ? start : Math.round((Number(value) + by) * 10) / 10))))
  return (
    <div className="stepper">
      <span className="stepper-label">{label}</span>
      <button type="button" aria-label={`Giảm ${label}`} onClick={() => bump(-step)}><Icon name="minus" /></button>
      <span className="stepper-value">
        <input aria-label={label} inputMode="decimal" value={value} placeholder="–"
          onChange={(e) => onChange(e.target.value.replace(',', '.').replace(/[^\d.]/g, '').slice(0, 5))}
          onFocus={(e) => e.target.select()} />
        <small>{unit}</small>
      </span>
      <button type="button" aria-label={`Tăng ${label}`} onClick={() => bump(step)}><Icon name="plus" /></button>
    </div>
  )
}

export function TagInput({ label, value, suggestions, onChange }: {
  label: string; value: string[]; suggestions: string[]; onChange: (v: string[]) => void
}) {
  const [text, setText] = useState('')
  const has = (t: string) => value.some((v) => v.toLowerCase() === t.toLowerCase())
  const add = (raw: string) => {
    const next = raw.split(/[,;\n]/).map((s) => s.trim()).filter((s) => s && !has(s))
    if (next.length) onChange([...value, ...next])
    setText('')
  }
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="tags">
        {value.map((t) => (
          <button type="button" className="tag-on" key={t} aria-label={`Bỏ ${t}`} onClick={() => onChange(value.filter((v) => v !== t))}>
            {t}<Icon name="x" size={14} />
          </button>
        ))}
        <input aria-label={label} value={text} enterKeyHint="done" placeholder="Gõ rồi nhấn Enter"
          onChange={(e) => (/[,;]$/.test(e.target.value) ? add(e.target.value) : setText(e.target.value))}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(text) } }}
          onBlur={() => add(text)} />
      </div>
      <div className="chips small">
        {suggestions.filter((s) => !has(s)).map((s) => <button type="button" className="chip" key={s} onClick={() => add(s)}>+ {s}</button>)}
      </div>
    </div>
  )
}

export function Switch({ label, hint, checked, onChange }: {
  label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="switch" onClick={() => onChange(!checked)}>
      <span><strong>{label}</strong>{hint && <small>{hint}</small>}</span>
      <span className="track"><span className="thumb" /></span>
    </button>
  )
}

export function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="time">
      <span>{label}</span>
      <input type="time" value={value} required onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

export function Banner({ tone = 'info', icon, children }: { tone?: 'info' | 'warn' | 'error'; icon?: IconName; children: ReactNode }) {
  return (
    <div className={`banner ${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon name={icon ?? (tone === 'info' ? 'check' : 'alert')} size={20} />
      <div>{children}</div>
    </div>
  )
}

export function Empty({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return <div className="empty"><span className="badge"><Icon name={icon} size={30} /></span><h2>{title}</h2>{children}</div>
}
