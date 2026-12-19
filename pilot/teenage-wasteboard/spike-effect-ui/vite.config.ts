import { defineConfig } from 'vite'

// The spike imports the engine from ../src and the fixtures from ../fixtures.
export default defineConfig({ server: { fs: { allow: ['..'] } }, build: { target: 'es2022' } })
