import { useEffect, useMemo } from 'react'
import { dayKey, nextDue } from '../lib/calc.js'
import { buildBriefing } from '../lib/briefing.js'
import { usePersistentState } from './usePersistentState.js'

/** Tages-Briefing: Kontext aus den Daten → /api/coach/briefing (später KI), Fallback lokal. Nur lokal gecacht, neu bei geänderter Datenlage. */
export function useBriefing(os) {
  const [cache, setCache] = usePersistentState('briefing', null)
  const today = dayKey(os.now)
  const y = new Date(os.now.getFullYear(), os.now.getMonth(), os.now.getDate() - 1)
  const ctx = useMemo(() => ({
    recovery: os.demo ? null : Math.round(os.bio.score),
    sleepH: os.demo ? null : +os.sleepH.toFixed(1),
    deltaKg: +os.forecast.diff.toFixed(1),
    streak: os.streakN,
    yesterday: os.days[dayKey(y)] ? { steps: os.days[dayKey(y)].steps, kcal: os.days[dayKey(y)].kcal } : null,
    pharmaDueIn: nextDue(os.pharmaLog, os.now)?.inDays ?? null,
  }), [os.demo, os.bio.score, os.sleepH, os.forecast.diff, os.streakN, os.days, os.pharmaLog, today]) // eslint-disable-line react-hooks/exhaustive-deps
  const key = JSON.stringify(ctx)
  const ready = os.syncMode !== 'connecting' && os.now.getHours() * 60 + os.now.getMinutes() >= 330

  useEffect(() => {
    if (!ready || (cache?.day === today && cache.key === key)) return
    let live = true
    const done = (b) => live && setCache({ day: today, key, b })
    fetch('/api/coach/briefing', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: key })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(done, () => done(buildBriefing(ctx)))
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready, today])

  return cache?.day === today ? cache.b : null
}
