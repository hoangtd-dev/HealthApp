import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useUser } from '../app/hooks'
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
  const url = `${location.origin}/api/mcp/${device!.inboxCode}`

  const run = async (task: () => Promise<unknown>, done: string) => {
    setError(''); setMessage('')
    try { await task(); setMessage(done) } catch (e) { setError((e as Error).message) }
  }
  function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    addUser(String(new FormData(e.currentTarget).get('name')))
    e.currentTarget.reset()
    navigate('/')
  }
  async function removeCurrent() {
    if (!confirm(`Xóa toàn bộ dữ liệu của "${user!.name}"? Không khôi phục được.`)) return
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
      if (!confirm(`Thay toàn bộ dữ liệu hiện tại bằng dữ liệu của: ${backup.users.map((u) => u.name).join(', ')}?`)) throw new Error('Đã hủy, chưa thay đổi gì.')
      await restoreBackup(backup)
    }, 'Đã khôi phục dữ liệu.')
  }
  async function wipe() {
    if (!confirm('Xóa toàn bộ dữ liệu của TẤT CẢ người dùng trên máy này? Không khôi phục được.')) return
    try { await removeFromInbox([]) } catch {
      if (!confirm('Chưa xóa được hộp thư trên server (nó tự hết hạn sau 7 ngày). Vẫn xóa dữ liệu trên máy?')) return
    }
    await clearDb()
    clearLocal()
    navigate('/')
  }

  return (
    <>
      <h1>Cài đặt</h1>
      {message && <div className="card brand" role="status">{message}</div>}
      {error && <div className="card error">{error}</div>}
      <div className="card">
        <h2>{user!.name}</h2>
        <Link className="button block" to="/settings/profile">Sửa hồ sơ</Link>
        <Link className="button block" to="/settings/routine">Thói quen hằng ngày</Link>
        {device!.users.length > 1 && <button className="danger block" onClick={() => void removeCurrent()}>Xóa người này</button>}
      </div>
      {device!.users.length < MAX_USERS && (
        <form className="card" onSubmit={add}>
          <h2>Thêm người dùng</h2>
          <input name="name" required maxLength={60} placeholder="Tên, ví dụ: Mẹ" />
          <button className="block">Thêm</button>
        </form>
      )}
      <div className="card">
        <h2>Kết nối với Claude</h2>
        {isDemo() ? <p>Không dùng được trong chế độ thử.</p> : <>
          <p className="muted">Thêm địa chỉ này vào claude.ai (Cài đặt, mục Connectors) một lần. Giữ bí mật: ai có nó đều đọc được kết quả đang chờ.</p>
          <input readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Địa chỉ connector" />
          <button className="block" onClick={() => void run(() => navigator.clipboard.writeText(url), 'Đã sao chép địa chỉ.')}>Sao chép địa chỉ</button>
          <button className="small danger" onClick={() => {
            if (!confirm('Đổi địa chỉ? Bạn phải thêm lại connector trong claude.ai.')) return
            void removeFromInbox([]).catch(() => {})
            saveDevice({ ...device!, inboxCode: randomHex(16) })
          }}>Đổi địa chỉ bí mật</button>
        </>}
      </div>
      <div className="card">
        <h2>Sao lưu</h2>
        <p className="muted">File có thông tin sức khỏe và không được mã hóa.</p>
        <button className="block" onClick={() => void run(download, 'Đã tạo file sao lưu.')}>Xuất file sao lưu</button>
        <label className="button block">Nhập file sao lưu<input type="file" accept="application/json,.json" hidden onChange={(e) => void restore(e)} /></label>
      </div>
      <div className="card">
        {!isDemo() && <button className="block" onClick={() => void seedDemo()}>Dùng thử với dữ liệu mẫu</button>}
        <button className="danger block" onClick={() => void wipe()}>Xóa toàn bộ dữ liệu</button>
      </div>
    </>
  )
}
