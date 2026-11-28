// Fällige Erinnerungen (rein): Blockstarts, Wasser-Takt, Curfew, Pharma. Ruhe 22:00–05:30.
import { PROFILE } from './constants.js'

const min = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m }
export const WINDOW = 60 // Minuten, in denen ein Termin nach seiner Uhrzeit noch gemeldet wird (kein Spam nach spätem App-Start)
const BLOCKS = [['b1', '06:00', 'Block 1: Morgen-Marsch starten'], ['b2', '13:30', 'Block 2: Nachmittags-Walk starten'], ['b3', '17:30', 'Block 3: Abend-Walk starten']]
const WATER_SLOTS = Array.from({ length: 9 }, (_, i) => 8 * 60 + i * 90) // 08:00, 09:30 … 20:00
const waterPace = (slot) => PROFILE.waterTargetL * Math.max(0, Math.min(1, (slot - 8 * 60) / (20 * 60 - 8 * 60)))

/**
 * @param {{ now: Date, daily: {done:boolean[], missed:boolean[], water:number}, pharmaDueIn: number|null, prefs: {on:boolean}, fired: string[] }} a
 * @returns {{id:string, text:string}[]}
 */
export function dueReminders({ now, daily, pharmaDueIn, prefs, fired }) {
  const t = now.getHours() * 60 + now.getMinutes()
  if (!prefs?.on || t >= 22 * 60 || t < 5 * 60 + 30) return []
  const due = (at) => t >= at && t < at + WINDOW
  const out = []
  BLOCKS.forEach(([id, at, text], i) => { if (due(min(at)) && !daily.done[i] && !daily.missed[i]) out.push({ id, text }) })
  for (const slot of WATER_SLOTS) if (due(slot) && daily.water < waterPace(slot)) out.push({ id: `water:${slot}`, text: `Wasser: ${daily.water.toFixed(1).replace('.', ',')} L, Soll jetzt ${waterPace(slot).toFixed(1).replace('.', ',')} L` })
  if (due(21 * 60 + 30)) out.push({ id: 'curfew', text: 'Curfew in 30 Min: runterfahren, Licht dimmen' })
  if (pharmaDueIn != null && pharmaDueIn <= 0 && due(8 * 60)) out.push({ id: 'pharma', text: pharmaDueIn < 0 ? 'Pharma-Gabe überfällig (laut deinem Protokoll)' : 'Pharma-Gabe heute fällig (laut deinem Protokoll)' })
  return out.filter((r) => !fired.includes(r.id))
}
