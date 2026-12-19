#!/usr/bin/env python3
"""Classify every changed line of the change step (baseline/ → final) by kind.

Rules (mechanical, so the numbers are reproducible; they are approximate, not a judgement call per line):
  test     the file is a *.test.ts or spec/spec.ts
  doc      a comment line
  wiring   an import line, or a host passing a prop through to a child
  contract a Schema line (props / messages / events / data shapes) or a line in d-capability/schema.ts
  config   inside e-configurable's ScoringConfig / defaultConfig / configure region
  view     inside a `view:` section (or a view-function file) and building elements: contains `h.`, a primitive
           call, or is purely structural (brackets / `return x` / ternary arms)
  logic    everything else: update handlers, scoring, ranking, lock/n-a rules, derivations computed in a view
Usage: python3 classify.py   (from research/eval-weighting/)
"""
import difflib, os, re, sys

VARIANTS = ['a-independent', 'b-visual-primitives', 'c-interaction-logic', 'd-capability', 'e-configurable']
SHARED = ['data.ts', 'spec/spec.ts']
PRIMS = re.compile(r'\b(Fader|LockedWeight|NotApplicableCell|ScoreCell|ScoreBar|OptionButton|SelectionStatus|ResetButton|WeightedScoring|EmbeddedScoring)\(')
STRUCT = re.compile(r'^[\s\)\}\],;]*$|^\s*(return \w+$|\? |: |\.\.\.\(|: \[\]|\}\)\)?,?$)')

def regions(lines, path):
    view_start = next((i for i, l in enumerate(lines) if re.match(r'\s+view: \(h', l)), None)
    cfg = (None, None)
    if path.endswith('ScoringModule.ts'):
        s = next(i for i, l in enumerate(lines) if l.startswith('export interface ScoringConfig'))
        e = next(i for i, l in enumerate(lines) if l.startswith('export const ScoringMessage'))
        cfg = (s, e)
    return view_start, cfg

def kind(line, idx, path, lines):
    body = line.strip()
    if path.endswith('.test.ts') or path.startswith('spec/'): return 'test'
    if body.startswith('//') or body.startswith('/**') or body.startswith('*'): return 'doc'
    if body.startswith('import '): return 'wiring'
    if path.endswith('schema.ts') or path == 'data.ts': return 'contract'
    view_start, (cs, ce) = regions(lines, path)
    if cs is not None and cs <= idx < ce:
        wm = next(i for i, l in enumerate(lines) if l.startswith('export const weightedMean'))
        wm_end = next(i for i in range(wm, len(lines)) if lines[i] == '}')
        return 'logic' if wm <= idx <= wm_end else 'config'
    if 'Schema.' in body: return 'contract'
    if re.search(r'locks: h\.props\.locks', body): return 'wiring'
    in_view = path.endswith('primitives.ts') or (view_start is not None and idx >= view_start)
    if in_view and ('h.' in body or PRIMS.search(body) or STRUCT.match(line)): return 'view'
    return 'logic'

def diff_file(base, final, path):
    a = open(base).read().splitlines() if os.path.exists(base) else []
    b = open(final).read().splitlines() if os.path.exists(final) else []
    counts = {}
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if tag == 'equal': continue
        for i in range(i1, i2):
            k = kind(a[i], i, path, a); counts[k] = counts.get(k, 0) + 1  # removed
        for j in range(j1, j2):
            k = kind(b[j], j, path, b); counts[k] = counts.get(k, 0) + 1  # added
    return counts

KINDS = ['logic', 'view', 'config', 'contract', 'wiring', 'doc', 'test']
def row(name, files, root):
    total = {}
    changed = 0
    for f in files:
        c = diff_file(os.path.join('baseline', root, f), os.path.join(root, f), os.path.join(root, f) if root else f)
        if c: changed += 1
        for k, v in c.items(): total[k] = total.get(k, 0) + v
    print(f"{name:22} files {changed:2}  " + '  '.join(f"{k} {total.get(k, 0):3}" for k in KINDS) + f"   (added+removed lines)")

if __name__ == '__main__':
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    row('shared (data+spec)', SHARED, '')
    for v in VARIANTS:
        files = sorted(set(os.listdir(v)) | set(os.listdir(os.path.join('baseline', v))))
        row(v, [f for f in files if f.endswith('.ts')], v)
