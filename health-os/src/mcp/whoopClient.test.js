import { describe, expect, it } from 'vitest'
import { missingRecovery, normalizeRecovery, normalizeSleep, normalizeWorkouts } from './whoopClient.js'

const V1 = { records: [{ created_at: '2026-11-28T06:00:00Z', score: { recovery_score: 71, hrv_rmssd_milli: 64.2, resting_heart_rate: 55, spo2_percentage: 97 } }] }
const FLAT = [{ recovery_score: 71, hrv_rmssd_milli: 64.2, resting_hr: 55, spo2: 97 }]
const CAMEL = { data: [{ score: { recoveryScore: 71, hrvRmssdMilli: 64.2, restingHeartRate: 55, spo2Percentage: 97 } }] }
const KEYED = { recovery: [{ recovery_score: 71, hrv: 64.2, rhr: 55, spo2: 97 }], cursor: 'x' }
const WRAPPED = { data: { records: V1.records } }

describe('Recovery-Formate', () => {
  it.each([['v1', V1], ['flach', FLAT], ['camelCase', CAMEL], ['Liste unter einem Schlüssel', KEYED], ['verschachtelt', WRAPPED]])('%s', (_, raw) => {
    expect(normalizeRecovery(raw)).toMatchObject({ score: 71, hrv: 64.2, rhr: 55, spo2: 97 })
  })
  it('meldet fehlende Felder, Text-Antwort ergibt null', () => {
    expect(missingRecovery(normalizeRecovery([{ recovery_score: 50 }]))).toEqual(['hrv', 'rhr', 'spo2'])
    expect(normalizeRecovery({ text: 'Not authorized' })).toBeNull()
  })
})

describe('Schlaf & Workouts, camelCase', () => {
  it('Schlafphasen in Stunden', () => {
    const n = normalizeSleep({ records: [{ end: '2026-11-28T05:00:00Z', score: { stageSummary: { totalSlowWaveSleepTimeMilli: 36e5, totalRemSleepTimeMilli: 36e5, totalLightSleepTimeMilli: 36e5 * 4 } } }] })
    expect(n[0].total).toBeCloseTo(6)
  })
  it('Workout mit camelCase-Zeiten', () => {
    const [w] = normalizeWorkouts({ items: [{ id: 'a', sportName: 'Functional Fitness', start: '2026-11-28T10:00:00Z', end: '2026-11-28T10:45:00Z', score: { averageHeartRate: 140 } }] })
    expect(w).toMatchObject({ sport: 'Functional Fitness', minutes: 45, avgHr: 140 })
  })
})
