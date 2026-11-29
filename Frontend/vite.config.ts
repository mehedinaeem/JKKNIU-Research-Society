import { defineConfig, Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Execute the same small handler locally and in production preview.
function registrationService(): Plugin {
  const install = (server: { middlewares: import('vite').Connect.Server }) => {
    server.middlewares.use('/api/event-registration', async (req, res) => {
      try {
        let body = ''
        for await (const chunk of req) {
          body += chunk
          if (Buffer.byteLength(body) > 4096) { res.statusCode = 413; res.end(); return }
        }
        const moduleUrl = new URL('./netlify/functions/event-registration.mjs', import.meta.url).href
        const { handler } = await import(/* @vite-ignore */ moduleUrl)
        const result = await handler({ httpMethod: req.method, headers: req.headers, body, local: true })
        res.writeHead(result.statusCode, result.headers)
        res.end(result.body)
      } catch {
        res.writeHead(502, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'Registration could not be confirmed. Please try again.' }))
      }
    })
  }
  return { name: 'event-registration-service', configureServer: install, configurePreviewServer: install }
}

export default defineConfig({ plugins: [react(), registrationService()] })
