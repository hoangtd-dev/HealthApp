import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import type { InboxItem } from '../../shared/schema'
import { PhotoButton } from '../components/capture'
import { Icon, type IconName } from '../components/Icon'
import { PhotoNoteHost } from '../components/PhotoNote'
import { ConfirmHost } from '../components/ui'
import { dayKey } from '../domain/day'
import { fetchInbox } from '../exchange/inbox'
import { setDemo, isDemo, saveDevice } from '../storage/local'
import { useUser } from './hooks'
import { DetailScreen } from '../screens/Detail'
import { ExportScreen } from '../screens/Export'
import { History } from '../screens/History'
import { Onboarding, ProfileScreen } from '../screens/Onboarding'
import { Receive } from '../screens/Receive'
import { ResultScreen } from '../screens/Result'
import { RoutineScreen } from '../screens/Routine'
import { Settings } from '../screens/Settings'
import { Today } from '../screens/Today'

const Tab = ({ to, icon, label }: { to: string; icon: IconName; label: string }) => (
  <NavLink to={to} end={to === '/'}><Icon name={icon} />{label}</NavLink>
)

export function App() {
  const { device, user, profile } = useUser()
  const { pathname } = useLocation()
  const navigate = useNavigate()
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

  if (!device || !user || !profile) return <main className="page plain"><Onboarding /><ConfirmHost /></main>

  const main = pathname === '/' || pathname === '/history' || pathname.startsWith('/result')
  return (
    <>
      <main className="page">
        {isDemo() && (
          <div className="banner warn">
            <Icon name="alert" size={20} />
            <div style={{ flex: 1 }}>Chế độ thử: dữ liệu mẫu</div>
            <button className="btn small soft" onClick={() => { setDemo(false); location.hash = '#/'; location.reload() }}>Thoát</button>
          </div>
        )}
        {main && device.users.length > 1 && (
          <div className="people" role="radiogroup" aria-label="Người dùng">
            {device.users.map((u) => (
              <button key={u.id} role="radio" aria-checked={u.id === user.id} className="person"
                onClick={() => saveDevice({ ...device, activeUserId: u.id })}>
                <span className="avatar">{u.name.charAt(0).toUpperCase()}</span>{u.name}
              </button>
            ))}
          </div>
        )}
        {inbox.items.length > 0 && pathname !== '/receive' && (
          <Link className="btn primary block" to="/receive"><Icon name="spark" />Có {inbox.items.length} kết quả mới</Link>
        )}
        <Routes>
          <Route path="/" element={<Today key={user.id} />} />
          <Route path="/export/:day" element={<ExportScreen key={user.id} />} />
          <Route path="/receive" element={<Receive inbox={inbox} refresh={refresh} />} />
          <Route path="/result/:day?" element={<ResultScreen key={user.id} />} />
          <Route path="/history" element={<History key={user.id} />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/settings/profile" element={<ProfileScreen key={user.id} />} />
          <Route path="/settings/detail" element={<DetailScreen key={user.id} />} />
          <Route path="/settings/routine" element={<RoutineScreen key={user.id} />} />
        </Routes>
      </main>
      <nav className="tabs">
        <Tab to="/" icon="home" label="Hôm nay" />
        <Tab to="/result" icon="spark" label="Kết quả" />
        <PhotoButton userId={user.id} day={() => dayKey()} camera className="fab" label="Chụp ảnh món ăn"
          onDone={() => navigate('/', { state: { captured: Date.now() } })}>
          <Icon name="camera" size={30} />
        </PhotoButton>
        <Tab to="/history" icon="chart" label="7 ngày" />
        <Tab to="/settings" icon="gear" label="Cài đặt" />
      </nav>
      <PhotoNoteHost />
      <ConfirmHost />
    </>
  )
}
