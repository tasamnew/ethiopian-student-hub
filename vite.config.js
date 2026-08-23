import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

// Dev/preview helper: serves the same api/chat.js handler that Vercel runs in
// production, so `npm run dev` has a working /api/chat endpoint without any
// extra tooling. The handler is imported lazily from disk (not bundled here).
function localApiPlugin() {
  function attach(middlewares) {
    middlewares.use('/api/chat', async (req, res) => {
      try {
        const moduleUrl = pathToFileURL(path.join(process.cwd(), 'api', 'chat.js')).href
        const { default: handler } = await import(moduleUrl)
        await handler(req, res)
      } catch (error) {
        console.error('[vite] /api/chat failed:', error)
        res.statusCode = 502
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(JSON.stringify({ error: 'The AI assistant is unavailable right now.' }))
      }
    })
  }

  return {
    name: 'esh-local-api',
    configureServer(server) {
      attach(server.middlewares)
    },
    configurePreviewServer(server) {
      attach(server.middlewares)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), localApiPlugin()],
})
