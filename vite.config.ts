import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VALUE_')
  const proxy = {
    '/api/value': {
      target: env.VALUE_API_BASE || 'http://127.0.0.1:8042',
      changeOrigin: true,
      rewrite: (path: string) => path.replace(/^\/api\/value/, ''),
    },
  }
  return {
    plugins: [react(), tailwind()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: { host: '127.0.0.1', port: 3021, strictPort: true, proxy },
    preview: { host: '127.0.0.1', port: 4021, proxy },
  }
})
