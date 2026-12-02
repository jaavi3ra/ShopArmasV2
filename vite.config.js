import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const { VITE_API_BASE_URL } = loadEnv(mode, process.cwd())

  return {
    plugins: [react()],
    server: {
      proxy: VITE_API_BASE_URL ? {
        '/api/': {
          target: VITE_API_BASE_URL,
          changeOrigin: true,
          configure(proxy) {
            proxy.on('proxyReq', (proxyReq, req) => {
              if (req.headers.origin === `http://${req.headers.host}`) {
                proxyReq.removeHeader('origin')
              }
            })
          },
        },
      } : undefined,
    },
  }
})
