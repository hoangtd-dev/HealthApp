import type { IncomingMessage } from 'node:http'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Chạy các hàm trong api/ khi dev, hộp thư nằm trong bộ nhớ. */
function devApi(): Plugin {
  const readBody = async (req: IncomingMessage) => {
    const chunks: Buffer[] = []
    for await (const c of req) chunks.push(c as Buffer)
    return Buffer.concat(chunks).toString('utf8')
  }
  return {
    name: 'dev-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const match = req.url?.match(/^\/api\/(mcp|inbox)\//)
        if (!match) return next()
        try {
          const mod = await server.ssrLoadModule(`/server/${match[1]}.ts`)
          const method = req.method ?? 'GET'
          const request = new Request(`http://localhost${req.url}`, {
            method,
            headers: req.headers as Record<string, string>,
            body: method === 'POST' ? await readBody(req) : undefined,
          })
          const response: Response = await (match[1] === 'mcp' ? mod.handleMcp : mod.handleInbox)(request)
          res.writeHead(response.status, Object.fromEntries(response.headers))
          res.end(await response.text())
        } catch (error) {
          console.error(error)
          res.writeHead(500).end()
        }
      })
    },
  }
}

export default defineConfig({ plugins: [react(), devApi()] })
