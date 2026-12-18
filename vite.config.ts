import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Parallel dev servers (one per worktree) each need their own dependency cache.
  cacheDir: process.env.VITE_CACHE_DIR || 'node_modules/.vite',
  // The analyser worklet imports these; Vite's dep scan never sees worklet code, so a fresh cache misses them.
  optimizeDeps: { include: ['pitchy', 'fft.js'] },
  test: { include: ['src/**/*.test.ts'] },
})
