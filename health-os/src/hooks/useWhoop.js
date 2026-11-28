import { useCallback, useEffect, useState } from 'react'
import {
  whoopApi, normalizeRecovery, normalizeHrvSeries, normalizeSleep, normalizeWorkouts, normalizeRecoveryHistory, normalizeSleepHistory, missingRecovery,
} from '../mcp/whoopClient.js'

const EMPTY = { history: null, workoutHistory: [], test: false, status: 'connecting', error: null, recovery: null, hrv: [], sleep: [], workouts: [], syncedAt: null, log: [] }

/**
 * Pollt die Whoop-MCP-Bridge:
 *   whoop_get_recovery -> Recovery, HRV, Ruhepuls, SpO2
 *   whoop_get_sleep    -> Schlafarchitektur (7 Nächte)
 *   whoop_get_workouts -> Workouts (-> XP im Aufrufer)
 * status: 'connecting' | 'connected' | 'offline'
 */
export function useWhoop(intervalMs = 5 * 60 * 1000) {
  const [data, setData] = useState(EMPTY)

  const sync = useCallback(async () => {
    const stamp = () => new Date().toLocaleTimeString('de-DE')
    const entries = []
    try {
      const st = await whoopApi.status()
      if (!st.connected) throw new Error(st.error || 'Bridge ohne MCP-Verbindung')
      const [rec, slp, wo] = await Promise.allSettled([whoopApi.recovery(7), whoopApi.sleep(8), whoopApi.workouts(10)])
      const next = {}
      if (rec.status === 'fulfilled') {
        next.recovery = normalizeRecovery(rec.value); next.hrv = normalizeHrvSeries(rec.value)
        { const miss = missingRecovery(next.recovery); entries.push({ tag: 'whoop_get_recovery', msg: !next.recovery ? 'keine Daten erkannt – Format prüfen (npm run doctor)' : `Recovery ${next.recovery.score ?? '–'} % · HRV ${Math.round(next.recovery.hrv ?? 0)} ms${miss.length ? ` · Felder fehlen: ${miss.join(', ')}` : ''}`, ok: !!next.recovery && !miss.length }) }
      } else entries.push({ tag: 'whoop_get_recovery', msg: rec.reason.message, ok: false })
      if (slp.status === 'fulfilled') {
        next.sleep = normalizeSleep(slp.value)
        entries.push({ tag: 'whoop_get_sleep', msg: `${next.sleep.length} Nächte geladen`, ok: true })
      } else entries.push({ tag: 'whoop_get_sleep', msg: slp.reason.message, ok: false })
      if (wo.status === 'fulfilled') {
        next.workouts = normalizeWorkouts(wo.value)
        entries.push({ tag: 'whoop_get_workouts', msg: `${next.workouts.length} Workouts`, ok: true })
      } else entries.push({ tag: 'whoop_get_workouts', msg: wo.reason.message, ok: false })
      setData((d) => ({ ...d, ...next, test: !!st.test, status: 'connected', error: null, syncedAt: new Date(), log: [...entries.map((e) => ({ ...e, ts: stamp() })), ...d.log].slice(0, 6) }))
    } catch (e) {
      setData((d) => ({ ...d, status: 'offline', error: String(e.message || e), log: [{ ts: stamp(), tag: 'bridge', msg: String(e.message || e), ok: false }, ...d.log].slice(0, 6) }))
    }
  }, [])

  // Historie (90 Tage Erholung/Schlaf, 30 Tage Workouts) – einmal je Verbindung, dann alle 6 Std
  const syncHistory = useCallback(async () => {
    try {
      const [rec, slp, wo] = await Promise.allSettled([whoopApi.recoveryHistory(90), whoopApi.sleepHistory(90), whoopApi.workoutsHistory(30)])
      setData((d) => ({
        ...d,
        history: { rec: rec.status === 'fulfilled' ? normalizeRecoveryHistory(rec.value) : [], sleep: slp.status === 'fulfilled' ? normalizeSleepHistory(slp.value) : [] },
        workoutHistory: wo.status === 'fulfilled' ? normalizeWorkouts(wo.value) : d.workoutHistory,
      }))
    } catch { /* Historie ist optional */ }
  }, [])
  const connected = data.status === 'connected'
  useEffect(() => {
    if (!connected) return
    syncHistory()
    const id = setInterval(syncHistory, 6 * 36e5)
    return () => clearInterval(id)
  }, [connected, syncHistory])

  useEffect(() => {
    sync()
    const id = setInterval(sync, intervalMs)
    return () => clearInterval(id)
  }, [sync, intervalMs])

  return { ...data, sync }
}
