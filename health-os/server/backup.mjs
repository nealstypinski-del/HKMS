// Backups des Zustands (data/backups, 14 Stück) und Prüfung von Import-Daten.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { SYNCED } from '../src/lib/syncMerge.js'

const NAME = /^state-\d{4}-\d{2}-\d{2}(-[a-z]+)?\.json$/
const today = () => new Date().toISOString().slice(0, 10)

export const listBackups = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => NAME.test(f)).sort().reverse() : [])

/** Kopiert state.json nach backups/state-<Tag>[-<tag>].json und behält die neuesten `keep`. */
export function backupNow(file, dir, { keep = 14, tag = '', day = today() } = {}) {
  if (!existsSync(file)) return null
  mkdirSync(dir, { recursive: true })
  const name = `state-${day}${tag ? `-${tag}` : ''}.json`
  copyFileSync(file, join(dir, name))
  for (const old of listBackups(dir).slice(keep)) unlinkSync(join(dir, old))
  return name
}

/** Backup-Dateiname → Zustand (Name wird gegen NAME geprüft, kein Pfad-Trick). */
export function readBackup(dir, name) {
  if (!NAME.test(name)) throw new Error('Ungültiger Backup-Name')
  return JSON.parse(readFileSync(join(dir, name), 'utf8'))
}

/** Import-Body ({ key: {v,ts} } oder { key: v }) → nur bekannte Schlüssel als { key: v }. */
export function parseImport(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Kein Zustands-Objekt')
  const out = {}
  for (const [k, e] of Object.entries(body)) if (SYNCED.has(k)) out[k] = e && typeof e === 'object' && 'v' in e ? e.v : e
  if (!Object.keys(out).length) throw new Error('Keine bekannten Daten gefunden')
  return out
}
