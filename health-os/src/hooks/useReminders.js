import { useEffect, useRef, useState } from 'react'
import { dayKey } from '../lib/calc.js'
import { nextDue } from '../lib/calc.js'
import { dueReminders } from '../lib/reminders.js'
import { modeFor } from './useMode.js'
import { usePersistentState } from './usePersistentState.js'

export const DEFAULT_PREFS = { on: true, sound: false, speech: false, notify: false }

const beep = () => { try { const c = new AudioContext(), o = c.createOscillator(); o.frequency.value = 880; o.connect(c.destination); o.start(); o.stop(c.currentTime + 0.18) } catch { /* Autoplay gesperrt */ } }

/** Erinnerungen pro Gerät (nicht synchronisiert): Banner immer, Ton/Sprache/Browser-Benachrichtigung optional; nachts stumm. */
export function useReminders(os) {
  const [prefs, setPrefs] = usePersistentState('remindPrefs', DEFAULT_PREFS)
  const [fired, setFired] = usePersistentState('remindFired', { day: '', ids: [] })
  const [banners, setBanners] = useState([])
  const today = dayKey(os.now)
  const ids = fired.day === today ? fired.ids : []
  const quiet = useRef(false)
  quiet.current = modeFor(os.now, new URLSearchParams(location.search).get('mode')) !== 'day'
  const due = dueReminders({ now: os.now, daily: os.daily, pharmaDueIn: nextDue(os.pharmaLog, os.now)?.inDays ?? null, prefs, fired: ids })
  const key = due.map((d) => d.id).join()

  useEffect(() => {
    if (!due.length || os.syncMode === 'connecting') return
    setFired({ day: today, ids: [...ids, ...due.map((d) => d.id)] })
    setBanners((b) => [...b, ...due.map((d) => ({ ...d, key: `${d.id}${Date.now()}` }))])
    if (!quiet.current) {
      const text = due.map((d) => d.text).join('. ')
      if (prefs.sound) beep()
      if (prefs.speech && 'speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; speechSynthesis.speak(u) }
      if (prefs.notify && window.isSecureContext && 'Notification' in window && Notification.permission === 'granted') new Notification('Neal Health OS', { body: text })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, os.syncMode])

  useEffect(() => {
    if (!banners.length) return
    const t = setTimeout(() => setBanners((b) => b.slice(1)), 20000)
    return () => clearTimeout(t)
  }, [banners])

  return { prefs, setPrefs, banners, dismiss: (k) => setBanners((b) => b.filter((x) => x.key !== k)) }
}
