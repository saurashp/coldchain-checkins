import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { processAIRequest } from './api/ai.ts'

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => chunks.push(chunk))
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8')
      if (!raw) {
        resolve({})
        return
      }
      try {
        resolve(JSON.parse(raw))
      } catch (err) {
        reject(err)
      }
    })
    req.on('error', reject)
  })
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(payload))
}

function localAiApiPlugin(geminiApiKey: string | undefined): Plugin {
  return {
    name: 'local-ai-api',
    configureServer(server) {
      server.middlewares.use('/api/ai', async (req, res, next) => {
        if (req.url && req.url !== '/' && req.url !== '') {
          next()
          return
        }

        if (req.method === 'GET') {
          sendJson(res, 200, {
            status: 'ok',
            geminiConfigured: Boolean(geminiApiKey && geminiApiKey.trim()),
          })
          return
        }

        if (req.method !== 'POST') {
          sendJson(res, 405, { error: 'Method not allowed' })
          return
        }

        try {
          const body = await readJsonBody(req)
          const result = await processAIRequest(body, geminiApiKey)
          sendJson(res, result.status, result.body)
        } catch {
          sendJson(res, 400, { error: 'Invalid JSON request body.' })
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const geminiApiKey = env.GEMINI_API_KEY || process.env.GEMINI_API_KEY

  return {
    plugins: [react(), tailwindcss(), localAiApiPlugin(geminiApiKey)],
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'react-vendor',
                test: /[\\/]node_modules[\\/](react|react-dom|react-router-dom)[\\/]/,
              },
              {
                name: 'supabase-vendor',
                test: /[\\/]node_modules[\\/]@supabase[\\/]/,
              },
            ],
          },
        },
      },
    },
  }
})
