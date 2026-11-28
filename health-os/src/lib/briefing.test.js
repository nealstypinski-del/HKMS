import { describe, expect, it } from 'vitest'
import { buildBriefing } from './briefing.js'

describe('Briefing', () => {
  it('Streak ab 3 Tagen, wenn Platz ist', () => {
    expect(buildBriefing({ recovery: 80, streak: 4 }).lines.join(' ')).toMatch(/Streak 4/)
  })
  it.each([[85, 'volle Last'], [50, 'Plan halten'], [20, 'Last senken']])('Erholung %i → %s', (rec, text) => {
    expect(buildBriefing({ recovery: rec }).headline).toContain(text)
  })
  it('ohne Daten freundlicher Standardtext, kein Absturz bei leerem Kontext', () => {
    expect(buildBriefing().headline).toMatch(/Keine Erholungsdaten/)
    expect(buildBriefing({ recovery: 'x', sleepH: NaN, yesterday: {} }).lines).toHaveLength(1)
  })
  it('Schlaf, gestern, Gewicht, Pharma, Streak werden genannt (max. 5 Zeilen)', () => {
    const b = buildBriefing({ recovery: 60, sleepH: 5.4, deltaKg: 2.2, streak: 4, pharmaDueIn: 0, yesterday: { steps: 15000, kcal: 1300 } })
    const t = b.lines.join(' ')
    expect(t).toMatch(/5,4 Std Schlaf/); expect(t).toMatch(/15\.000 Schritte/); expect(t).toMatch(/2,2 kg über SOLL/); expect(t).toMatch(/Pharma/)
    expect(t).not.toMatch(/Streak/) // niedrigste Priorität, fällt bei voller Liste weg
    expect(b.lines.length).toBeLessThanOrEqual(5)
    expect(b.source).toBe('regel')
  })
  it('im Plan: Kurs halten; fällige Pharma-Gabe nur bei ≤ 0', () => {
    expect(buildBriefing({ recovery: 80, deltaKg: 0.2, pharmaDueIn: 3 }).lines.join(' ')).toMatch(/Kurs halten/)
    expect(buildBriefing({ recovery: 80, pharmaDueIn: 3 }).lines.join(' ')).not.toMatch(/Pharma/)
  })
})
