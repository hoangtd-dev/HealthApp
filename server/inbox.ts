import { codeFrom, json } from './http.js'
import { getStore } from './store.js'

export async function handleInbox(request: Request): Promise<Response> {
  const code = codeFrom(request)
  if (!code) return json({ error: 'Địa chỉ không hợp lệ' }, 404)
  if (request.method === 'GET') return json({ items: await getStore().list(code) })
  if (request.method === 'DELETE') {
    const ids = (new URL(request.url).searchParams.get('exportId') ?? '').split(',').filter(Boolean)
    const store = getStore()
    await store.remove(code, ids.length ? ids : (await store.list(code)).map((i) => i.exportId))
    return json({ ok: true })
  }
  return json({ error: 'Không hỗ trợ' }, 405)
}
