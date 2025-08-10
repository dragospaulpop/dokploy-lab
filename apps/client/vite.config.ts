import tailwindcss from '@tailwindcss/vite'
import viteReact from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

import { tanstackRouter } from '@tanstack/router-plugin/vite'
import { resolve } from 'node:path'

import os from 'node:os'

const isWSL =
  process.platform === 'linux' &&
  os.release().toLowerCase().includes('microsoft')

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    tanstackRouter({
      target: 'react',
      autoCodeSplitting: true,
    }),
    viteReact(),
    tailwindcss(),
  ],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    // let Vite access files up to repo root (monorepo)
    fs: { allow: [resolve(__dirname, '..', '..')] },
    // needed when editing files on /mnt/c from WSL
    watch: isWSL ? { usePolling: true, interval: 100 } : undefined,
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
    },
  },
})
