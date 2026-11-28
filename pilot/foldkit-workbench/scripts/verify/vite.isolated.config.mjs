/**
 * Vite config for sandboxed verification only.
 *
 * Mirrors vite.config.ts except: the `unibas` plugin (model middleware) is NOT imported at
 * all, so no environment variable can enable it; the cache lives in the sandbox's /tmp
 * (node_modules is mounted read-only); host/port come from owned-server.mjs with strictPort.
 */
import { defineConfig } from 'vite'
import { join } from 'node:path'

const tmp = process.env.VERIFY_TMP ?? '/tmp/verify'

export default defineConfig({
  root: join(import.meta.dirname, '../..'),
  plugins: [],
  cacheDir: join(tmp, 'vite-cache'),
  clearScreen: false,
  server: { host: '127.0.0.1', strictPort: true, open: false, fs: { strict: true } },
  preview: { host: '127.0.0.1', strictPort: true, open: false },
  build: {
    rollupOptions: {
      input: { main: 'index.html', studio: 'studio.html' },
    },
  },
})
