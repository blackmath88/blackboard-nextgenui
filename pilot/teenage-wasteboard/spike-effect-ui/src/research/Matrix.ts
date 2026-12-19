// Section 7 · the abstraction matrix, rendered from the catalogue and research/levels.ts — the same data the code
// and the validator use, so the view cannot drift from what exists.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { CATALOGUE, type Level, MODULE_IDS } from '../workspace/catalogue.ts'
import { FAMILIES, LEVELS, PIECES } from './levels.ts'

export const Matrix = Html.component({ name: 'Matrix', model: Schema.Null, message: UiSchema.TaggedEnum({}) }).make({
  init: () => null,
  update: {},
  view: (h) => {
    const levels = Object.keys(LEVELS) as Level[]
    const cell = (l: Level, f: (typeof FAMILIES)[number]) => {
      const mods = MODULE_IDS.filter((m) => CATALOGUE[m].level === l && CATALOGUE[m].family === f).map((m) => CATALOGUE[m].title)
      const pieces = PIECES.filter((p) => p.level === l && p.families.includes(f) && p.families.length < FAMILIES.length).map((p) => (p.reuse === 'missing' ? `${p.name} — missing` : p.name))
      const all = [...mods, ...pieces]
      return h.td.class(all.length ? 'mx-cell' : 'mx-cell is-empty').children(...all.map((n) => h.span.key(n).class(n.endsWith('— missing') ? 'is-missing' : '').children(n)))
    }
    return h.main.class('research').children(
      h.header.class('ws-bar').children(h.span.class('ws-brand').children('ABSTRACTION MATRIX'), h.a.attrs({ href: '?' }).children('Workspace'), h.a.attrs({ href: '?view=scales' }).children('Scales')),
      h.p.class('research-lede').children('What actually exists, by level and family. Empty cells are empty. Pieces that serve every family (tokens, chrome, the props/events convention) are listed below the grid, not repeated in each cell.'),
      h.div.class('mx-scroll').children(h.table.class('mx').children(
        h.thead.children(h.tr.children(h.th.children(''), ...FAMILIES.map((f) => h.th.attr('scope', 'col').key(f).children(f.toUpperCase())))),
        h.tbody.children(...levels.map((l) => h.tr.key(l).children(h.th.attr('scope', 'row').children(`${l} ${LEVELS[l]}`), ...FAMILIES.map((f) => cell(l, f))))),
      )),
      h.h2.children('CROSS-CUTTING AND MISSING'),
      h.table.class('mx-list').children(
        h.thead.children(h.tr.children(...['Piece', 'Level', 'Where', 'Reuse', 'Note'].map((c) => h.th.attr('scope', 'col').children(c)))),
        h.tbody.children(...PIECES.map((p) => h.tr.key(p.name).class(`is-${p.reuse.replace(' ', '-')}`).children(
          h.td.children(p.name), h.td.children(p.level), h.td.class('mono').children(p.where), h.td.children(p.reuse), h.td.children(p.note)))),
      ),
      h.h2.children('MODULE CONTRACTS'),
      h.div.class('mx-scroll').children(h.table.class('mx-list').children(
        h.thead.children(h.tr.children(...['Module', 'Family · level', 'Inputs', 'Events', 'Rights', 'Local state', 'Survives removal', 'Domain'].map((c) => h.th.attr('scope', 'col').children(c)))),
        h.tbody.children(...MODULE_IDS.map((m) => {
          const c = CATALOGUE[m]
          return h.tr.key(m).children(
            h.td.children(c.title), h.td.children(`${c.family} · ${c.level}`), h.td.class('mono').children(c.inputs.join(', ')),
            h.td.class('mono').children(c.events.join(', ') || '—'), h.td.children(c.mandate.join(', ') || '—'),
            h.td.children(c.state.local.join('; ')), h.td.children(c.survivesRemoval), h.td.children(c.domain))
        })),
      )),
    )
  },
})
