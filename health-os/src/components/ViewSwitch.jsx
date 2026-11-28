import { COLORS } from '../lib/constants.js'

export const VIEWS = [['hq', 'HQ'], ['analyse', 'ANALYSE'], ['history', 'VERLAUF'], ['week', 'WOCHE'], ['pharma', 'PHARMA'], ['training', 'TRAINING']]

export function ViewSwitch({ view, onChange, onSettings }) {
  // WAI-ARIA-Tabs: Pfeiltasten wechseln und fokussieren, nur der aktive Tab ist per Tab erreichbar
  const arrows = (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!d) return
    const i = (VIEWS.findIndex(([id]) => id === view) + d + VIEWS.length) % VIEWS.length
    onChange(VIEWS[i][0])
    requestAnimationFrame(() => e.currentTarget.querySelectorAll('[role=tab]')[i]?.focus())
  }
  return (
    <div role="tablist" aria-label="Ansicht" onKeyDown={arrows} className="mono no-print flex max-w-full overflow-x-auto rounded-xl border border-white/15 text-[11px] font-bold tracking-[.12em] no-scrollbar">
      {VIEWS.map(([id, l]) => (
        <button key={id} role="tab" aria-selected={view === id} tabIndex={view === id ? 0 : -1} type="button" onClick={() => onChange(id)} className="flex-none cursor-pointer px-3 py-2 transition-colors"
          style={{ background: view === id ? `${COLORS.cyan}26` : 'transparent', color: view === id ? COLORS.cyan : 'rgba(235,240,255,.7)' }}>{l}</button>
      ))}
      {onSettings && <button type="button" onClick={onSettings} aria-label="Einstellungen" title="Einstellungen" className="flex-none cursor-pointer px-3 py-2 text-white/70 hover:text-cyan">⚙</button>}
    </div>
  )
}
