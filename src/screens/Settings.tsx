import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useUser } from '../app/hooks'
import { Icon, type IconName } from '../components/Icon'
import { ask, Banner, Sheet } from '../components/ui'
import { seedDemo } from '../demo/seed'
import { dayKey, randomHex } from '../domain/day'
import { removeFromInbox } from '../exchange/inbox'
import { buildBackup, parseBackup, restoreBackup } from '../storage/backup'
import { clearDb, deleteUserRows } from '../storage/db'
import { addUser, clearLocal, isDemo, removeUserData, saveDevice } from '../storage/local'

export const MAX_USERS = 4

export function Settings() {
  const { device, user } = useUser()
  const navigate = useNavigate()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState('')
  const url = `${location.origin}/api/mcp/${device!.inboxCode}`

  const run = async (task: () => Promise<unknown>, done: string) => {
    setError(''); setMessage('')
    try { await task(); setMessage(done) } catch (e) { setError((e as Error).message) }
  }
  function add(e: FormEvent) {
    e.preventDefault()
    if (!newName.trim()) return
    setAdding(false)
    addUser(newName)
    navigate('/')
  }
  async function rotate() {
    if (!(await ask({ title: 'Đổi địa chỉ bí mật?', body: 'Bạn phải thêm lại connector trong claude.ai.', ok: 'Đổi địa chỉ' }))) return
    void removeFromInbox([]).catch(() => {})
    saveDevice({ ...device!, inboxCode: randomHex(16) })
    setMessage('Đã đổi địa chỉ.')
  }
  async function removeCurrent() {
    if (!(await ask({ title: `Xóa dữ liệu của ${user!.name}?`, body: 'Không khôi phục được.', ok: 'Xóa người này', danger: true }))) return
    await deleteUserRows(user!.id)
    removeUserData(user!.id)
    const users = device!.users.filter((u) => u.id !== user!.id)
    saveDevice({ ...device!, users, activeUserId: users[0].id })
  }
  async function download() {
    const blob = new Blob([JSON.stringify(await buildBackup())], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `sao-luu-dinh-duong-${dayKey()}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  async function restore(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    await run(async () => {
      const backup = parseBackup(await file.text())
      if (!(await ask({ title: 'Thay dữ liệu hiện tại?', body: `Sẽ dùng dữ liệu của: ${backup.users.map((u) => u.name).join(', ')}.`, ok: 'Khôi phục', danger: true }))) throw new Error('Đã hủy, chưa thay đổi gì.')
      await restoreBackup(backup)
    }, 'Đã khôi phục dữ liệu.')
  }
  async function wipe() {
    if (!(await ask({ title: 'Xóa toàn bộ dữ liệu?', body: 'Dữ liệu của TẤT CẢ người dùng trên máy này. Không khôi phục được.', ok: 'Xóa tất cả', danger: true }))) return
    try { await removeFromInbox([]) } catch {
      if (!(await ask({ title: 'Chưa xóa được hộp thư', body: 'Bản trên server tự hết hạn sau 7 ngày. Vẫn xóa dữ liệu trên máy?', ok: 'Vẫn xóa', danger: true }))) return
    }
    await clearDb()
    clearLocal()
    navigate('/')
  }

  const row = (icon: IconName, title: string, sub?: string) => (
    <>
      <span className="badge"><Icon name={icon} /></span>
      <span className="grow"><strong>{title}</strong>{sub && <small>{sub}</small>}</span>
      <Icon name="chevron" size={18} />
    </>
  )

  return (
    <>
      <h1>Cài đặt</h1>
      {message && <Banner>{message}</Banner>}
      {error && <Banner tone="error">{error}</Banner>}

      <h3>Người dùng</h3>
      <div className="list">
        {device!.users.map((u) => (
          <button className="item" key={u.id} aria-pressed={u.id === user!.id} onClick={() => saveDevice({ ...device!, activeUserId: u.id })}>
            <span className="avatar">{u.name.charAt(0).toUpperCase()}</span>
            <span className="grow"><strong>{u.name}</strong>{u.id === user!.id && <small>Đang xem</small>}</span>
            {u.id === user!.id && <Icon name="check" />}
          </button>
        ))}
        {device!.users.length < MAX_USERS && <button className="item" onClick={() => { setNewName(''); setAdding(true) }}>{row('plus', 'Thêm người dùng')}</button>}
      </div>

      <h3>Của {user!.name}</h3>
      <div className="list">
        <Link className="item" to="/settings/profile">{row('user', 'Hồ sơ', 'Chiều cao, cân nặng, dị ứng…')}</Link>
        <Link className="item" to="/settings/detail">{row('spark', 'Phân tích chuyên sâu', 'Triệu chứng, chỉ số, khẩu vị…')}</Link>
        <Link className="item" to="/settings/routine">{row('clock', 'Thói quen hằng ngày', 'Giờ ngủ, ăn, tắm…')}</Link>
        {device!.users.length > 1 && <button className="item danger-text" onClick={() => void removeCurrent()}>{row('trash', `Xóa ${user!.name}`)}</button>}
      </div>

      <h3>Kết nối với Claude</h3>
      <div className="card">
        {isDemo() ? <p className="muted">Không dùng được trong chế độ thử.</p> : <>
          <p className="muted">Thêm địa chỉ này vào Connectors trên claude.ai một lần. Giữ bí mật: ai có nó đều đọc được kết quả đang chờ.</p>
          <input className="input field" readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Địa chỉ connector" />
          <button className="btn primary block" onClick={() => void run(() => navigator.clipboard.writeText(url), 'Đã sao chép địa chỉ.')}><Icon name="copy" />Sao chép địa chỉ</button>
          <button className="btn ghost small block" onClick={() => void rotate()}>Đổi địa chỉ bí mật</button>
        </>}
      </div>

      <h3>Dữ liệu</h3>
      <div className="list">
        <button className="item" onClick={() => void run(download, 'Đã tạo file sao lưu.')}>{row('download', 'Xuất file sao lưu', 'Có thông tin sức khỏe, không mã hóa')}</button>
        <label className="item">{row('upload', 'Nhập file sao lưu')}<input className="sr-only" type="file" accept="application/json,.json" onChange={(e) => void restore(e)} /></label>
        {!isDemo() && <button className="item" onClick={() => void seedDemo()}>{row('spark', 'Dùng thử dữ liệu mẫu', 'Không đụng dữ liệu thật')}</button>}
        <button className="item danger-text" onClick={() => void wipe()}>{row('trash', 'Xóa toàn bộ dữ liệu')}</button>
      </div>

      {adding && (
        <Sheet title="Thêm người dùng" onClose={() => setAdding(false)}>
          <form onSubmit={add}>
            <input className="input field" aria-label="Tên người dùng" autoFocus maxLength={60} placeholder="Tên, ví dụ: Mẹ" value={newName} onChange={(e) => setNewName(e.target.value)} />
            <button className="btn primary block" disabled={!newName.trim()}>Thêm</button>
          </form>
        </Sheet>
      )}
    </>
  )
}
