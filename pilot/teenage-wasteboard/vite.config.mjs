import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

// Reuse the reference CSS only. No HTML or JS from the prototype runs.
const source = readFileSync(
  new URL('../../research/surround-16/16-blackboard-surround.html', import.meta.url),
  'utf8',
)
const css = source.match(/<style>([\s\S]*?)<\/style>/)?.[1]
if (!css) throw new Error('Missing Surround 16 stylesheet')
export default defineConfig({
  plugins: [
    {
      name: 'surround-reference-style',
      transformIndexHtml: {
        order: 'pre',
        handler: (page) => page.replace('<!-- reference -->', () => '<style>' + css + '</style>'),
      },
    },
  ],
})
