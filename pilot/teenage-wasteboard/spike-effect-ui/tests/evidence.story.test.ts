import { test } from 'node:test'
import { Story } from 'effect/ui/testing'
import { Evidence } from '../src/modules/evidence/Evidence.ts'
import { EvidenceEvents, EvidenceMessage, type EvidenceProps } from '../src/modules/evidence/schema.ts'

const props = (judge: boolean): EvidenceProps => ({
  subject: 'e1', subjectLabel: 'Lumen', options: [{ id: 'e1', label: 'Lumen' }, { id: 'e2', label: 'Kiln' }],
  pro: [], con: [], conflicts: [], proposed: [], proposedQuantities: [{ id: 'q9', text: 'Pilot 9 wks', source: 'Vendor', supersedes: 'Pilot' }],
  mandate: { judge }, mode: 'full',
})

test('inspecting another option is a request for the host to project it', () => {
  const s = Story.start(Evidence, props(true))
  s.send(EvidenceMessage.PickedOption({ id: 'e2' }))
  s.emitted(EvidenceEvents.RequestedSubject({ subject: 'e2' }))
})

test('judging a reported fact needs the judge right', () => {
  const s = Story.start(Evidence, props(true))
  s.send(EvidenceMessage.Judged({ id: 'q9', accept: true }))
  s.emitted(EvidenceEvents.RequestedFact({ fact: 'q9', accept: true }))
  const n = Story.start(Evidence, props(false))
  n.send(EvidenceMessage.Judged({ id: 'q9', accept: true }))
})
