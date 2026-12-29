import { saveSchema, type InboxItem } from '../../shared/schema'
import { isDemo, loadDevice } from '../storage/local'

async function call(path: string, init?: RequestInit) {
  let response: Response
  try { response = await fetch(path, { ...init, cache: 'no-store' }) } catch {
    throw new Error('Mất mạng, chưa kiểm tra được kết quả. Dữ liệu của bạn vẫn còn nguyên.')
  }
  if (!response.ok) throw new Error(`Máy chủ hộp thư đang lỗi (mã ${response.status}). Thử lại sau, hoặc dán kết quả bằng tay.`)
  return response
}

export async function fetchInbox(): Promise<InboxItem[]> {
  const device = loadDevice()
  if (!device || isDemo()) return []
  const response = await call(`/api/inbox/${device.inboxCode}`)
  const body = (await response.json().catch(() => null)) as { items?: unknown[] } | null
  if (!Array.isArray(body?.items)) throw new Error('Hộp thư trả về dữ liệu lạ. Bạn có thể dán kết quả bằng tay.')
  return body.items.filter((i): i is InboxItem => saveSchema.safeParse(i).success)
}

export async function removeFromInbox(exportIds: string[]) {
  const device = loadDevice()
  if (!device || isDemo()) return
  const query = exportIds.length ? `?exportId=${exportIds.join(',')}` : ''
  await call(`/api/inbox/${device.inboxCode}${query}`, { method: 'DELETE' })
}
