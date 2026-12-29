import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { saveShape } from '../shared/schema.js'
import { codeFrom, json } from './http.js'
import { getStore } from './store.js'

const MAX_BODY = 100_000

export async function handleMcp(request: Request): Promise<Response> {
  const code = codeFrom(request)
  if (!code) return json({ error: 'Địa chỉ không hợp lệ' }, 404)
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } })
  const body = await request.text()
  if (body.length > MAX_BODY) return json({ error: 'Dữ liệu quá lớn' }, 413)

  const server = new McpServer({ name: 'nhat-ky-dinh-duong', version: '1.0.0' })
  server.registerTool('save_analysis', {
    title: 'Lưu kết quả phân tích dinh dưỡng',
    description: 'Gửi kết quả phân tích của một ngày về app Nhật ký dinh dưỡng. Dùng đúng exportId và day ghi trong lời nhắc.',
    inputSchema: saveShape,
  }, async (args) => {
    await getStore().put(code, { ...args, receivedAt: new Date().toISOString() })
    return { content: [{ type: 'text', text: 'Đã gửi về app. Người dùng mở app để xem trước và bấm Lưu.' }] }
  })

  // Không giữ phiên: mỗi request một server và transport riêng (hợp với serverless).
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  await server.connect(transport)
  return transport.handleRequest(new Request(request.url, { method: 'POST', headers: request.headers, body }))
}
