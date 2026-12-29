import { useEffect, useState, useSyncExternalStore } from 'react'
import { getRevision, loadDevice, loadProfile, subscribe } from '../storage/local'

export const useRevision = () => useSyncExternalStore(subscribe, getRevision)

export function useUser() {
  useRevision()
  const device = loadDevice()
  const user = device?.users.find((u) => u.id === device.activeUserId) ?? device?.users[0] ?? null
  return { device, user, profile: user ? loadProfile(user.id) : null }
}

/** Đọc dữ liệu bất đồng bộ, đọc lại khi dữ liệu thay đổi. */
export function useAsync<T>(load: () => Promise<T>, deps: unknown[]) {
  const revision = useRevision()
  const [state, setState] = useState<{ data?: T; error?: string; key?: string }>({})
  const key = JSON.stringify(deps)
  useEffect(() => {
    let alive = true
    load().then(
      (data) => alive && setState({ data, key }),
      (e: Error) => alive && setState({ error: e.message, key }),
    )
    return () => { alive = false }
  }, [revision, key])
  // Không trả dữ liệu của người hoặc ngày khác.
  return state.key === key ? state : {}
}
