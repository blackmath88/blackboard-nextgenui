import { defineConfig } from 'vitest/config'

// Node only. No DOM emulation and no browser: every test drives pure functions.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    server: { deps: { inline: ['foldkit'] } },
  },
})
