import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const port = Number(process.env.ACCOUNTABLE_PORT ?? 5173)
const apiPort = process.env.ACCOUNTABLE_API_PORT ?? '8000'
const pathTo = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': pathTo('./src') } },
  // One cache per port, because Vite won't let two servers share one, and tests can run beside the app
  cacheDir: pathTo(`../node_modules/.vite/${port}`),
  server: {
    host: '127.0.0.1',
    port,
    strictPort: true,
    // The backend compares the Host and Origin headers to turn away other sites, so Host must stay as it is
    proxy: { '/api': { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false } },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test-setup.ts',
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      reporter: 'text',
      // Naming the files counts the ones that no test imports too
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test-setup.ts', 'src/test-utils.tsx'],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
})
