import { Redis } from '@upstash/redis'
import type { InboxItem } from '../shared/schema.js'

export interface Store {
  list(code: string): Promise<InboxItem[]>
  put(code: string, item: InboxItem): Promise<void>
  remove(code: string, exportIds: string[]): Promise<void>
}

const TTL_SECONDS = 7 * 24 * 3600
export const MAX_ITEMS = 20
const key = (code: string) => `inbox:${code}`
const fresh = (i: InboxItem) => Date.now() - Date.parse(i.receivedAt) < TTL_SECONDS * 1000

export function memoryStore(): Store {
  const data = new Map<string, Map<string, InboxItem>>()
  return {
    async list(code) { return [...(data.get(code)?.values() ?? [])].filter(fresh) },
    async put(code, item) {
      const box = data.get(code) ?? new Map<string, InboxItem>()
      box.delete(item.exportId)
      box.set(item.exportId, item)
      while (box.size > MAX_ITEMS) box.delete(box.keys().next().value!)
      data.set(code, box)
    },
    async remove(code, ids) { ids.forEach((id) => data.get(code)?.delete(id)) },
  }
}

function redisStore(url: string, token: string): Store {
  const redis = new Redis({ url, token })
  const list = async (code: string) =>
    Object.values((await redis.hgetall<Record<string, InboxItem>>(key(code))) ?? {}).filter(fresh)
  return {
    list,
    async put(code, item) {
      const old = (await list(code)).filter((i) => i.exportId !== item.exportId)
        .sort((a, b) => a.receivedAt.localeCompare(b.receivedAt))
      const extra = old.slice(0, Math.max(0, old.length - MAX_ITEMS + 1)).map((i) => i.exportId)
      if (extra.length) await redis.hdel(key(code), ...extra)
      await redis.hset(key(code), { [item.exportId]: item })
      await redis.expire(key(code), TTL_SECONDS)
    },
    async remove(code, ids) { if (ids.length) await redis.hdel(key(code), ...ids) },
  }
}

let cached: Store | undefined
export function getStore(): Store {
  if (cached) return cached
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN
  if (url && token) return (cached = redisStore(url, token))
  if (process.env.VERCEL) throw new Error('Chưa cấu hình Redis: thiếu KV_REST_API_URL và KV_REST_API_TOKEN')
  return (cached = memoryStore())
}
