// An experience, written as data: what it is for, which modules it installs, and what each module may ask for.
// A deliberately small, honest stand-in for the thesis' `Experience.define` — not an Effect UI API.
import learning from '../../../fixtures/learning-platform.json' with { type: 'json' }
import typeface from '../../../fixtures/typeface-family.json' with { type: 'json' }
import type { Mandate } from '../modules/comparison/schema.ts'

export interface ExperienceDefinition {
  readonly id: string
  readonly purpose: string
  readonly fixture: unknown
  readonly modules: { readonly comparison: Mandate }
}

export const experiences: ReadonlyArray<ExperienceDefinition> = [
  {
    id: 'learning-platform',
    purpose: 'Choose a learning platform with the team',
    fixture: learning,
    modules: { comparison: { select: true, weigh: true } },
  },
  {
    id: 'typeface-family',
    purpose: 'Choose a typeface family; the brand team fixed the weights',
    fixture: typeface,
    modules: { comparison: { select: true, weigh: false } },
  },
]
