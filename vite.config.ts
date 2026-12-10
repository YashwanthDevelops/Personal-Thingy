import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const { PORT = '3000' } = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  const apiPort = mode === 'mobile' ? '3001' : PORT
  return {
    plugins: [react(), tailwindcss()],
    build: {
      rolldownOptions: {
        input: { desktop: 'index.html', mobile: 'mobile/index.html' },
        output: { codeSplitting: { groups: [{ name: 'liquid-glass', test: /\/vendor\/liquid-glass\// }] } },
      },
    },
    server: {
      proxy: { '/api': { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false } },
    },
  }
})
