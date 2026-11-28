import { describe, expect, it } from 'vitest'
import { dueReminders } from './reminders.js'

const at = (h, m = 0) => new Date(2026, 10, 28, h, m)
const base = { daily: { done: [false, false, false], missed: [false, false, false], water: 0 }, pharmaDueIn: null, prefs: { on: true }, fired: [] }
const ids = (o) => dueReminders({ ...base, ...o }).map((r) => r.id)

describe('Erinnerungen', () => {
  it('Blockstart nur im Zeitfenster und nur wenn offen', () => {
    expect(ids({ now: at(6, 5) })).toEqual(['b1'])
    expect(ids({ now: at(7, 30) })).toEqual([])
    expect(ids({ now: at(6, 5), daily: { ...base.daily, done: [true, false, false] } })).toEqual([])
    expect(ids({ now: at(6, 5), daily: { ...base.daily, missed: [true, false, false] } })).toEqual([])
  })
  it('bereits gemeldet wird nicht wiederholt', () => {
    expect(ids({ now: at(6, 5), fired: ['b1'] })).toEqual([])
  })
  it('Wasser nur, wenn hinter dem Soll-Pfad', () => {
    const water = (o) => ids(o).filter((i) => i.startsWith('water'))
    expect(water({ now: at(14, 0) })).toEqual(['water:840'])
    expect(water({ now: at(14, 0), daily: { ...base.daily, water: 5 } })).toEqual([])
  })
  it('Curfew und Pharma', () => {
    expect(ids({ now: at(21, 35) })).toEqual(['curfew'])
    expect(ids({ now: at(8, 10), pharmaDueIn: 0 })).toContain('pharma')
    expect(ids({ now: at(8, 10), pharmaDueIn: 3 })).not.toContain('pharma')
  })
  it('Ruhezeit 22:00–05:30 und ausgeschaltet → nichts', () => {
    expect(ids({ now: at(22, 10) })).toEqual([])
    expect(ids({ now: at(5, 0) })).toEqual([])
    expect(ids({ now: at(6, 5), prefs: { on: false } })).toEqual([])
  })
})
