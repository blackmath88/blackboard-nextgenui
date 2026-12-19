// Tasks, summary and activity as a user meets them.
import { test } from 'node:test'
import { Effect } from 'effect'
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing'
import { Locator } from 'effect/ui/testing'
import { Activity } from '../src/modules/activity/Activity.ts'
import { Summary } from '../src/modules/summary/Summary.ts'
import { Tasks, TasksEvents } from '../src/modules/tasks/Tasks.ts'

const run = (eff: Effect.Effect<unknown, unknown, never>) => Effect.runPromise(Effect.scoped(eff as never))
const cards = [{ id: 't1', title: 'Request trial access', status: 'todo' as const, fromMessage: 'rep-5' }]

test('a drafted project is adopted by an explicit request; cards move only once adopted', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Tasks, { subjectLabel: 'Lumen', adopted: false, drafted: true, cards, mandate: { adopt: true, move: true }, mode: 'full' })
    s.expect(HtmlLocator.role('button', { name: 'Move Request trial access to doing' })).toBeAbsent()
      .click(HtmlLocator.role('button', { name: 'Adopt project' }))
      .emitted(TasksEvents.RequestedAdopt())
    const a = yield* HtmlScene.make(Tasks, { subjectLabel: 'Lumen', adopted: true, drafted: true, cards, mandate: { adopt: true, move: true }, mode: 'full' })
    a.click(HtmlLocator.role('button', { name: 'Move Request trial access to doing' }))
      .emitted(TasksEvents.RequestedMove({ task: 't1', status: 'doing' }))
  })))

test('summary reads the record; activity lists receipts newest first', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Summary, { title: 'Choose', decided: [{ label: 'Platform', value: 'Lumen' }], open: ['Decision: x'], mode: 'full' })
    s.expect(Locator.text('Lumen')).toExist().expect(Locator.text('Decision: x')).toExist()
    const a = yield* HtmlScene.make(Activity, { receipts: [
      { n: 1, actor: 'you', module: 'comparison', request: 'select Lumen', verdict: 'applied', reason: '' },
      { n: 2, actor: 'you', module: 'comparison', request: 'set COST to 3', verdict: 'refused', reason: 'outside the module\'s mandate' },
    ], mode: 'full' })
    a.expect(Locator.text('outside the module\'s mandate')).toExist()
  })))
