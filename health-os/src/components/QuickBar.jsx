import { useState } from 'react'
import { COLORS } from '../lib/constants.js'
import { fmt } from '../lib/calc.js'
import { Btn, Field } from './ui.jsx'
import { MealForm } from './MealForm.jsx'

/** Feste Schnell-Erfassung am unteren Rand (nur Handy): Wasser, Schritte, Gewicht, Mahlzeit, nächster Block. */
export function QuickBar({ os }) {
  const { actions, daily, weight, blocks } = os
  const [sheet, setSheet] = useState(null)
  const [kg, setKg] = useState('')
  const next = blocks.findIndex((b) => !b.done && !b.missed && !b.swim)
  const saveWeight = () => { if (actions.submitWeight(parseFloat(kg.replace(',', '.')))) { setKg(''); setSheet(null) } }
  const toggle = (s) => setSheet((c) => (c === s ? null : s))

  return (
    <div className="no-print fixed inset-x-0 bottom-0 z-40 flex flex-col gap-2 border-t border-white/15 bg-black/90 px-3 pt-2 backdrop-blur-xl md:hidden" style={{ paddingBottom: 'max(8px, env(safe-area-inset-bottom))' }}>
      {sheet === 'weight' && (
        <div className="flex items-end gap-2">
          <Field label={`Gewicht (aktuell ${fmt(weight, 1)} kg)`} unit="kg" value={kg} onChange={setKg} step="0.1" onKeyDown={(e) => e.key === 'Enter' && saveWeight()} autoFocus />
          <Btn color={COLORS.emerald} active onClick={saveWeight}>Senden</Btn>
        </div>
      )}
      {sheet === 'meal' && <div className="max-h-[50vh] overflow-y-auto"><MealForm actions={actions} daily={daily} /></div>}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1" role="toolbar" aria-label="Schnell-Erfassung">
        <Btn onClick={() => actions.setWater(daily.water + 0.25)} className="flex-none">+0,25 L <span className="text-white/60">({fmt(daily.water, 1)})</span></Btn>
        <Btn onClick={() => actions.setWater(daily.water + 0.5)} className="flex-none">+0,5 L</Btn>
        <Btn onClick={() => actions.addSteps(1000)} className="flex-none">+1.000 Schritte</Btn>
        <Btn active={sheet === 'weight'} onClick={() => toggle('weight')} className="flex-none">Gewicht</Btn>
        <Btn active={sheet === 'meal'} onClick={() => toggle('meal')} className="flex-none">Mahlzeit</Btn>
        <Btn color={COLORS.emerald} disabled={next < 0} onClick={() => actions.toggleDone(next)} className="flex-none disabled:opacity-40">{next < 0 ? 'Alle Blöcke ✓' : `Block ${next + 1} erledigt`}</Btn>
      </div>
    </div>
  )
}
