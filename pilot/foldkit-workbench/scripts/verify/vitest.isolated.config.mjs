/**
 * Unit-test config for sandboxed verification. Loaded with `--configLoader native` (plain ESM
 * import, no bundling into node_modules/.vite-temp). Self-contained copy of vitest.config.ts —
 * keep the `test` block in sync with it — with the cache moved to the sandbox's /tmp
 * (node_modules is mounted read-only).
 */
import { defineConfig } from 'vitest/config'
import { join } from 'node:path'

const tmp = process.env.VERIFY_TMP ?? '/tmp/verify'

export default defineConfig({
  root: join(import.meta.dirname, '../..'),
  cacheDir: join(tmp, 'vitest-cache'),
  test: {
    environment: 'happy-dom',
    setupFiles: ['./src/vitest-setup.ts'],
    include: ['src/**/*.test.ts'],
    server: {
      deps: {
        inline: ['foldkit', '@foldkit/ui'],
      },
    },
  },
})
