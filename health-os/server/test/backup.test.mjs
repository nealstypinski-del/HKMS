import { describe, expect, it } from 'vitest'
import { mkdtempSync, writeFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { backupNow, listBackups, parseImport, readBackup } from '../backup.mjs'

const tmp = () => mkdtempSync(join(tmpdir(), 'nhos-bk-'))

describe('Backups', () => {
  it('rotiert auf die neuesten N und überschreibt denselben Tag', () => {
    const d = tmp(), f = join(d, 'state.json'), dir = join(d, 'b')
    writeFileSync(f, '{"weight":{"v":1,"ts":1}}')
    for (let i = 1; i <= 5; i++) backupNow(f, dir, { keep: 3, day: `2026-11-0${i}` })
    backupNow(f, dir, { keep: 3, day: '2026-11-05' })
    expect(listBackups(dir)).toEqual(['state-2026-11-05.json', 'state-2026-11-04.json', 'state-2026-11-03.json'])
  })
  it('liefert null ohne Zustandsdatei und kennt Tags', () => {
    const d = tmp()
    expect(backupNow(join(d, 'fehlt.json'), join(d, 'b'))).toBeNull()
    writeFileSync(join(d, 's.json'), '{}')
    expect(backupNow(join(d, 's.json'), join(d, 'b'), { tag: 'vorimport', day: '2026-11-28' })).toBe('state-2026-11-28-vorimport.json')
  })
  it('readBackup lehnt Pfad-Tricks ab', () => {
    expect(() => readBackup('/tmp', '../etc/passwd')).toThrow()
  })
})

describe('Import-Prüfung', () => {
  it('nimmt {v,ts} und nackte Werte, nur bekannte Schlüssel', () => {
    expect(parseImport({ weight: { v: 130, ts: 5 }, dose: 45, evil: 1, __proto__x: 2 })).toEqual({ weight: 130, dose: 45 })
  })
  it('lehnt Fremdformate ab', () => {
    expect(() => parseImport([])).toThrow()
    expect(() => parseImport({ evil: 1 })).toThrow()
    expect(() => parseImport(null)).toThrow()
  })
})
