import { describe, expect, it } from 'vitest'
import { decideSync } from './syncMerge.js'

describe('decideSync', () => {
  const keys = ['a', 'b', 'c', 'd']
  it('neuerer Zeitstempel gewinnt, fehlend wird ergänzt, gleich/leer bleibt', () => {
    const local = { a: { ts: 1 }, b: { ts: 5 }, c: { ts: 3 } }
    const server = { a: { ts: 2 }, b: { ts: 4 }, c: { ts: 3 }, d: { ts: 9 } }
    expect(decideSync(keys, local, server)).toEqual({ pull: ['a', 'd'], push: ['b'] })
  })
  it('frisches Gerät (lokal leer) schiebt nichts auf den Server', () => {
    expect(decideSync(keys, {}, { a: { ts: 1 }, b: { ts: 2 } })).toEqual({ pull: ['a', 'b'], push: [] })
  })
  it('Server leer, lokal vorhanden → hochladen', () => {
    expect(decideSync(keys, { a: { ts: 1 } }, {})).toEqual({ pull: [], push: ['a'] })
  })
})
