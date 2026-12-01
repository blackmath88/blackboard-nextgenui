import { defineConfig } from 'vite'

// Build only. This session ran no dev server and no browser against it.
export default defineConfig({
  server: { host: '127.0.0.1', port: 4330, strictPort: true },
  preview: { host: '127.0.0.1', port: 4331, strictPort: true },
})
