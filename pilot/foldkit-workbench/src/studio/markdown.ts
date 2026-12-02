/**
 * Safe rich Markdown for chat and representation text.
 *
 * Parsing is delegated to `marked` (GFM: headings, nested and task lists,
 * tables, fenced code, block quotes, links, strikethrough) — but only its
 * *lexer*. Marked's HTML renderer is never called. Tokens are mapped onto the
 * closed `Block` / `Inline` vocabulary below and the view builds DOM nodes from
 * that vocabulary, so:
 *
 * - raw HTML in a reply is shown as literal text, never interpreted;
 * - links survive only with an http(s) or mailto target, everything else is text;
 * - images are reduced to their alt text (no remote loads);
 * - `[[object-id]]` workspace references and `$…$` / `$$…$$` math are explicit
 *   tokens. Math is rendered by KaTeX to MathML with `trust: false`.
 */

import { Marked, type Token, type TokenizerAndRendererExtension } from 'marked'

export type Inline =
  | { kind: 'text'; text: string }
  | { kind: 'strong' | 'em' | 'del'; children: Inline[] }
  | { kind: 'code'; text: string }
  | { kind: 'math'; tex: string }
  | { kind: 'link'; href: string; children: Inline[] }
  | { kind: 'ref'; id: string }
  | { kind: 'break' }

export type ListItem = { text: string; inline: Inline[]; checked?: boolean; blocks: Block[] }

export type Block =
  | { kind: 'heading'; level: number; text: string; inline: Inline[] }
  | { kind: 'paragraph'; text: string; inline: Inline[] }
  | { kind: 'quote'; text: string; blocks: Block[] }
  | { kind: 'code'; text: string; lang?: string }
  | { kind: 'math'; tex: string }
  | { kind: 'rule' }
  | { kind: 'list'; ordered: boolean; start?: number; items: ListItem[] }
  | { kind: 'table'; head: string[]; align: ('start' | 'end' | 'center')[]; rows: string[][]; headInline: Inline[][]; rowsInline: Inline[][][] }

const RefId = '[A-Za-z0-9][A-Za-z0-9._-]*'

const extensions: TokenizerAndRendererExtension[] = [
  {
    name: 'ref', level: 'inline',
    start: (src) => { const at = src.indexOf('[['); return at < 0 ? undefined : at },
    tokenizer(src) {
      const hit = new RegExp(`^\\[\\[(${RefId})\\]\\]`).exec(src)
      return hit ? { type: 'ref', raw: hit[0], id: hit[1] } : undefined
    },
  },
  {
    name: 'mathBlock', level: 'block',
    start: (src) => { const at = src.search(/(^|\n)(\$\$|\\\[)/); return at < 0 ? undefined : at },
    tokenizer(src) {
      const hit = /^\$\$\s*([\s\S]+?)\s*\$\$[ \t]*(?:\n|$)/.exec(src) ?? /^\\\[\s*([\s\S]+?)\s*\\\][ \t]*(?:\n|$)/.exec(src)
      return hit ? { type: 'mathBlock', raw: hit[0], tex: hit[1] } : undefined
    },
  },
  {
    name: 'mathInline', level: 'inline',
    start: (src) => { const at = src.search(/\$|\\\(/); return at < 0 ? undefined : at },
    tokenizer(src) {
      // `$x$` needs non-space edges and must not run into a digit, so prices like "5 $ und 6 $" stay text.
      const hit = /^\$(?![\s$])((?:\\.|[^$\\\n])+?)(?<!\s)\$(?!\d)/.exec(src) ?? /^\\\(((?:\\.|[^\\\n])+?)\\\)/.exec(src)
      return hit ? { type: 'mathInline', raw: hit[0], tex: hit[1] } : undefined
    },
  },
]

const md = new Marked({ gfm: true, breaks: false })
md.use({ extensions })

const SafeHref = /^(https?:\/\/|mailto:)/i

const decode = (text: string) => text.replace(/&(amp|lt|gt|quot|#39);/g, (_, e: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e] ?? _)

type Tok = Token & { tokens?: Token[]; text?: string; id?: string; tex?: string; href?: string }

const inlineOf = (tokens: ReadonlyArray<Token> | undefined): Inline[] => {
  const out: Inline[] = []
  const push = (text: string) => {
    if (!text) return
    const last = out.at(-1)
    if (last?.kind === 'text') last.text += text
    else out.push({ kind: 'text', text })
  }
  for (const token of (tokens ?? []) as Tok[]) {
    switch (token.type) {
      case 'text': case 'escape':
        if (token.tokens?.length) out.push(...inlineOf(token.tokens))
        else push(decode(token.text ?? ''))
        break
      case 'strong': case 'em': case 'del': {
        const children = inlineOf(token.tokens)
        // `**[[id]]**` is a plain reference, as before.
        if (children.length === 1 && children[0]!.kind === 'ref') out.push(children[0]!)
        else out.push({ kind: token.type, children })
        break
      }
      // code is literal: no entity decoding (`&lt;div&gt;` in backticks stays exactly that)
      case 'codespan': out.push({ kind: 'code', text: token.text ?? '' }); break
      case 'br': out.push({ kind: 'break' }); break
      case 'ref': out.push({ kind: 'ref', id: token.id ?? '' }); break
      case 'mathInline': out.push({ kind: 'math', tex: token.tex ?? '' }); break
      case 'link': {
        const children = inlineOf(token.tokens)
        if (SafeHref.test(token.href ?? '')) out.push({ kind: 'link', href: token.href!, children })
        else out.push(...children)
        break
      }
      case 'image': push(token.text ? `[Bild: ${token.text}]` : '[Bild]'); break
      // Raw HTML, and anything unknown, is shown literally.
      default: push(token.raw ?? '')
    }
  }
  return out
}

const blocksOf = (tokens: ReadonlyArray<Token>): Block[] => {
  const out: Block[] = []
  for (const token of tokens as Tok[]) {
    switch (token.type) {
      case 'space': case 'def': break
      case 'heading': out.push({ kind: 'heading', level: (token as { depth: number }).depth, text: token.text ?? '', inline: inlineOf(token.tokens) }); break
      case 'paragraph': case 'text': out.push({ kind: 'paragraph', text: token.text ?? '', inline: inlineOf(token.tokens ?? [{ type: 'text', raw: token.raw, text: token.text ?? '' } as Token]) }); break
      case 'blockquote': out.push({ kind: 'quote', text: token.text ?? '', blocks: blocksOf(token.tokens ?? []) }); break
      case 'code': {
        const lang = ((token as { lang?: string }).lang ?? '').trim().split(/\s+/)[0]
        out.push({ kind: 'code', text: token.text ?? '', ...(lang ? { lang: lang.slice(0, 24) } : {}) })
        break
      }
      case 'mathBlock': out.push({ kind: 'math', tex: token.tex ?? '' }); break
      case 'hr': out.push({ kind: 'rule' }); break
      case 'list': {
        const list = token as unknown as { ordered: boolean; start: number | ''; items: Array<{ text: string; task: boolean; checked?: boolean; tokens: Token[] }> }
        out.push({
          kind: 'list', ordered: list.ordered, ...(typeof list.start === 'number' && list.start !== 1 ? { start: list.start } : {}),
          items: list.items.map((item) => {
            const inner = item.tokens.filter((t) => t.type !== 'checkbox')
            const first = inner[0] as Tok | undefined
            const lead = first && (first.type === 'text' || first.type === 'paragraph')
            return {
              text: lead ? (first.text ?? '') : '',
              inline: lead ? inlineOf(first.tokens ?? [first]) : [],
              ...(item.task ? { checked: !!item.checked } : {}),
              blocks: blocksOf(lead ? inner.slice(1) : inner),
            }
          }),
        })
        break
      }
      case 'table': {
        const table = token as unknown as { header: Array<{ text: string; tokens: Token[] }>; align: Array<'left' | 'right' | 'center' | null>; rows: Array<Array<{ text: string; tokens: Token[] }>> }
        out.push({
          kind: 'table',
          head: table.header.map((c) => c.text),
          align: table.align.map((a) => (a === 'right' ? 'end' : a === 'center' ? 'center' : 'start')),
          rows: table.rows.map((row) => row.map((c) => c.text)),
          headInline: table.header.map((c) => inlineOf(c.tokens)),
          rowsInline: table.rows.map((row) => row.map((c) => inlineOf(c.tokens))),
        })
        break
      }
      // Raw HTML blocks and unknown tokens are shown literally.
      default: out.push({ kind: 'paragraph', text: token.raw.trim(), inline: [{ kind: 'text', text: token.raw.trim() }] })
    }
  }
  return out
}

const MaxSource = 20_000
const cache = new Map<string, Block[]>()

/** Parse Markdown into the closed block vocabulary. Results are memoised (bounded). */
export const blocks = (source: string): Block[] => {
  const hit = cache.get(source)
  if (hit) return hit
  let parsed: Block[]
  try {
    parsed = blocksOf(md.lexer(source.slice(0, MaxSource)))
  } catch {
    parsed = [{ kind: 'paragraph', text: source, inline: [{ kind: 'text', text: source }] }]
  }
  if (cache.size > 400) cache.clear()
  cache.set(source, parsed)
  return parsed
}

/** Parse a single line of inline Markdown (labels, cells). */
export const inlines = (text: string): Inline[] => {
  try {
    return inlineOf(md.Lexer.lexInline(text.slice(0, MaxSource), md.defaults))
  } catch {
    return [{ kind: 'text', text }]
  }
}

const mathCache = new Map<string, string>()

type RenderMath = (tex: string, options: Record<string, unknown>) => string
let renderMath: RenderMath | null = null

/**
 * KaTeX is loaded on demand as its own chunk (it is larger than the rest of
 * the studio together). Until it arrives, math shows as its TeX source.
 */
export const loadMath = (): Promise<boolean> =>
  renderMath
    ? Promise.resolve(true)
    : import('katex').then((module) => { renderMath = module.default.renderToString as RenderMath; return true }, () => false)

/**
 * TeX → MathML markup via KaTeX. `trust: false` (no \href, \includegraphics or
 * HTML extensions), bounded input and macro expansion; a TeX error renders as
 * the escaped source rather than throwing. This is the only place the studio
 * hands markup — KaTeX's own, escaped output — to the DOM as HTML. Returns ''
 * while KaTeX is not loaded (the view then shows the TeX source as text).
 */
export const mathMarkup = (tex: string, display: boolean): string => {
  if (!renderMath) return ''
  const key = `${display ? 'D' : 'I'}${tex}`
  const hit = mathCache.get(key)
  if (hit !== undefined) return hit
  let html: string
  try {
    html = renderMath(tex.slice(0, 800), { output: 'mathml', displayMode: display, throwOnError: false, trust: false, strict: 'ignore', maxExpand: 200, maxSize: 12 })
  } catch {
    html = ''
  }
  if (mathCache.size > 300) mathCache.clear()
  mathCache.set(key, html)
  return html
}

/**
 * Cut streamed text so that half-typed syntax never flashes: an unfinished
 * `[[reference`, an open `**`, an unclosed inline `$…` or an incomplete table row.
 */
export const streamSafe = (text: string): string => {
  let out = text.replace(/\[\[[^\]]*\]?$/, '')
  if ((out.match(/\*\*/g)?.length ?? 0) % 2 === 1) out = out.replace(/\*\*([^*]*)$/, '$1')
  // display math: nothing of a `$$` block shows before its closing line
  const fences = [...out.matchAll(/^[ \t]*\$\$[ \t]*$/gm)]
  if (fences.length % 2 === 1) out = out.slice(0, fences.at(-1)!.index)
  const lineStart = out.lastIndexOf('\n') + 1
  const line = out.slice(lineStart)
  if (/^\s*\|/.test(line) && !/\|\s*$/.test(line)) out = out.slice(0, lineStart)
  else if (!/^\s*\$\$/.test(line) && (line.match(/(?<!\\)\$/g)?.length ?? 0) % 2 === 1) out = out.slice(0, lineStart + line.lastIndexOf('$'))
  // a table needs its header and delimiter row before it can render as a table
  // (linear scan from the end; no backtracking regex on model text)
  const lines = out.split('\n')
  let first = lines.length
  while (first > 0 && (/^[ \t]*\|/.test(lines[first - 1]!) || (first === lines.length && lines[first - 1] === ''))) first--
  const rows = lines.slice(first).filter((l) => l !== '')
  if (rows.length === 1) out = lines.slice(0, first).join('\n') + (first > 0 ? '\n' : '')
  return out
}

const fenceOpen = (text: string) => (text.match(/^\s*```/gm)?.length ?? 0) % 2 === 1

/**
 * Deterministic reveal cadence for a streamed reply: the next cut position.
 *
 * Prose advances by whole words (about `step` characters per tick); table rows,
 * fenced code lines and display math arrive line by line so structure never
 * renders half-built. With `reduced` (prefers-reduced-motion) the reply arrives
 * a whole block at a time instead of word by word.
 */
export const nextShown = (markdown: string, shown: number, reduced = false, step = 10): number => {
  const end = markdown.length
  if (shown >= end) return end
  if (reduced) {
    const gap = markdown.indexOf('\n\n', shown + 1)
    return gap < 0 ? end : gap + 2
  }
  const lineStart = markdown.lastIndexOf('\n', shown - 1) + 1
  const lineEnd = (() => { const at = markdown.indexOf('\n', shown); return at < 0 ? end : at + 1 })()
  const line = markdown.slice(lineStart, lineEnd)
  if (/^\s*(\||\$\$|```)/.test(line) || fenceOpen(markdown.slice(0, lineStart))) return lineEnd
  let at = Math.min(end, shown + step)
  while (at < end && !/\s/.test(markdown[at]!)) at++
  while (at < end && /[ \t]/.test(markdown[at]!)) at++
  // one step never crosses into the next line: structure there decides its own cadence
  return Math.min(at, lineEnd)
}
