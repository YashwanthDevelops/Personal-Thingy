import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const { PORT = '3000' } = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  return {
    plugins: [react(), tailwindcss()],
    build: {
      rolldownOptions: {
        output: { codeSplitting: { groups: [{ name: 'liquid-glass', test: /\/vendor\/liquid-glass\// }] } },
      },
    },
    server: {
      proxy: { '/api': { target: `http://127.0.0.1:${PORT}`, changeOrigin: false } },
    },
  }
})
