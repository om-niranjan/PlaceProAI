import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { cwd } from 'node:process'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, cwd(), '')
  const apiBase = env.VITE_API_URL || 'https://placepro-ai-recruitx.onrender.com/api'
  const apiTarget = new URL(apiBase).origin

  return {
    plugins: [react()],
    server: {
      headers: {
        "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
      },
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
          secure: true,
          configure(proxy) {
            // Keep API requests same-origin in the browser; the proxy talks to Render.
            proxy.on('proxyReq', proxyReq => proxyReq.removeHeader('origin'));
          },
        },
      },
    },
  }
})
