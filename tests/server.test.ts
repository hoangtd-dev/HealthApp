import { describe, expect, it } from 'vitest'
import { fakeAnalysis } from '../src/demo/fake'
import { handleInbox } from '../server/inbox'
import { handleMcp } from '../server/mcp'

const code = 'a'.repeat(32)
const rpc = async (method: string, params: unknown, path = code) => {
  const res = await handleMcp(new Request(`https://x.test/api/mcp/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  }))
  return { status: res.status, body: await res.json() }
}
const inbox = async (method = 'GET', query = '') =>
  (await handleInbox(new Request(`https://x.test/api/inbox/${code}${query}`, { method }))).json()
const args = { exportId: 'abc123', day: '2026-12-29', model: 'claude', analysis: fakeAnalysis(['ab12']) }

describe('API', () => {
  it('khởi tạo và liệt kê công cụ', async () => {
    const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } })
    expect(init.body.result.serverInfo.name).toBe('nhat-ky-dinh-duong')
    const tools = await rpc('tools/list', {})
    expect(tools.body.result.tools[0].name).toBe('save_analysis')
    expect(tools.body.result.tools[0].inputSchema.properties.analysis).toBeDefined()
  })
  it('lưu, đọc, xóa', async () => {
    const saved = await rpc('tools/call', { name: 'save_analysis', arguments: args })
    expect(saved.body.result.isError).toBeFalsy()
    expect((await inbox()).items).toHaveLength(1)
    await inbox('DELETE', '?exportId=abc123')
    expect((await inbox()).items).toHaveLength(0)
  })
  it('trả lỗi để Claude sửa khi sai schema', async () => {
    const bad = { ...args, analysis: { ...args.analysis, suggestions: [] } }
    const out = await rpc('tools/call', { name: 'save_analysis', arguments: bad })
    expect(out.body.result.isError).toBe(true)
    expect(JSON.stringify(out.body.result.content)).toContain('suggestions')
    expect((await inbox()).items).toHaveLength(0)
  })
  it('từ chối mã sai và GET', async () => {
    expect((await rpc('tools/list', {}, 'abc')).status).toBe(404)
    expect((await handleMcp(new Request(`https://x.test/api/mcp/${code}`))).status).toBe(405)
  })
})
