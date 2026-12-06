/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Relative asset paths so the build works from chrome-extension:// URLs.
  base: './',
  plugins: [react(), tailwindcss()],
  test: { environment: 'node', maxWorkers: 2, include: ['src/**/*.test.ts'] },
  build: {
    target: 'es2022',
    modulePreload: { polyfill: false },
    assetsInlineLimit: 0,
    reportCompressedSize: true,
  },
})
