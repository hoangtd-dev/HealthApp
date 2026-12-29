import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import type { InboxItem } from '../../shared/schema'
import { setDemo, isDemo, saveDevice } from '../storage/local'
import { fetchInbox } from '../exchange/inbox'
import { useUser } from './hooks'
import { ExportScreen } from '../screens/Export'
import { History } from '../screens/History'
import { Onboarding, ProfileScreen } from '../screens/Onboarding'
import { Receive } from '../screens/Receive'
import { ResultScreen } from '../screens/Result'
import { RoutineScreen } from '../screens/Routine'
import { Settings } from '../screens/Settings'
import { Today } from '../screens/Today'

export function App() {
  const { device, user, profile } = useUser()
  const { pathname } = useLocation()
  const [inbox, setInbox] = useState<{ items: InboxItem[]; error?: string }>({ items: [] })

  const refresh = useCallback(async () => {
    try { setInbox({ items: await fetchInbox() }) } catch (e) { setInbox((s) => ({ ...s, error: (e as Error).message })) }
  }, [])
  useEffect(() => {
    void refresh()
    const onVisible = () => { if (document.visibilityState === 'visible') void refresh() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh, device?.inboxCode])
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  if (!device || !user || !profile) return <main className="page"><Onboarding /></main>

  return (
    <>
      <main className="page">
        {isDemo() && (
          <div className="card warn row">
            <span className="grow">Chế độ thử: dữ liệu mẫu</span>
            <button className="small" onClick={() => { setDemo(false); location.hash = '#/'; location.reload() }}>Thoát</button>
          </div>
        )}
        <header className="top">
          <label className="row">
            <span className="muted">Đang xem:</span>
            <select aria-label="Chọn người dùng" value={user.id} style={{ width: 'auto' }}
              onChange={(e) => saveDevice({ ...device, activeUserId: e.target.value })}>
              {device.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </label>
        </header>
        {inbox.items.length > 0 && pathname !== '/receive' && (
          <Link className="button primary block" to="/receive">Có {inbox.items.length} kết quả mới từ Claude</Link>
        )}
        <Routes>
          <Route path="/" element={<Today key={user.id} />} />
          <Route path="/export/:day" element={<ExportScreen key={user.id} />} />
          <Route path="/receive" element={<Receive inbox={inbox} refresh={refresh} />} />
          <Route path="/result/:day?" element={<ResultScreen key={user.id} />} />
          <Route path="/history" element={<History />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/settings/profile" element={<ProfileScreen key={user.id} />} />
          <Route path="/settings/routine" element={<RoutineScreen key={user.id} />} />
        </Routes>
      </main>
      <nav className="tabs">
        <NavLink to="/" end>Hôm nay</NavLink>
        <NavLink to="/result">Kết quả</NavLink>
        <NavLink to="/history">7 ngày</NavLink>
        <NavLink to="/settings">Cài đặt</NavLink>
      </nav>
    </>
  )
}
