import { describe, expect, it } from 'vitest'

import { facts } from '../facts/fixture.js'
import { factsDigest } from '../facts/digest.js'
import { validateSurface } from '../compose/validate.js'
import { specimens } from './library.js'

describe('specimen library', () => {
  for (const s of specimens) {
    it(`${s.id} passes every validation stage`, () => {
      const verdict = validateSurface(s.surface, { facts })
      expect(verdict.issues.filter((i) => i.severity === 'error')).toEqual([])
      expect(verdict.ok).toBe(true)
    })
  }

  it('alternative compositions of one family bind to the same fact digest', () => {
    const digests = new Set(specimens.map((s) => (s.surface as { facts: string }).facts))
    expect([...digests]).toEqual([factsDigest])
  })
})
