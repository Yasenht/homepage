import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'VITE_')
  // The dashboard and inner pages join a build only when they have a server, or in an explicit demo build.
  const cms = !!env.VITE_API_URL || mode === 'demo'
  return {
  plugins: [react(), tailwindcss()],
  // The API on the same origin, so its cookies work as they do in production.
  server: { proxy: { '/api': 'http://localhost:3742' } },
  build: {
    // `public/_headers` and `worker/index.js` name this folder too.
    assetsDir: 'static',
    rollupOptions: {
      input: {
        ar: resolve(import.meta.dirname, 'index.html'),
        en: resolve(import.meta.dirname, 'en/index.html'),
        ...(cms
          ? {
              admin: resolve(import.meta.dirname, 'admin/index.html'),
              pages: resolve(import.meta.dirname, 'pages/index.html'),
            }
          : {}),
      },
    },
  },
  }
})
