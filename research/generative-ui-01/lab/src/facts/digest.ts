import { facts } from './fixture.js'

/** FNV-1a over the serialised fact document: a short, stable fingerprint. */
export const digestOf = (value: unknown): string => {
  const text = JSON.stringify(value)
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

export const factsDigest = `kp27-${digestOf(facts)}`
