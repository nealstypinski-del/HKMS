import { COLORS } from '../lib/constants.js'

export function ReminderBanner({ items, onDismiss }) {
  if (!items.length) return null
  return (
    <div className="no-print fixed inset-x-0 top-2 z-[45] flex flex-col items-center gap-2 px-3" role="status" aria-live="polite">
      {items.map((b) => (
        <div key={b.key} className="mono flex max-w-xl items-center gap-3 rounded-xl border bg-black/90 px-4 py-2.5 text-sm font-bold backdrop-blur-xl" style={{ borderColor: COLORS.amber, color: COLORS.amber, boxShadow: `0 0 24px ${COLORS.amber}55` }}>
          <span className="flex-1">{b.text}</span>
          <button type="button" onClick={() => onDismiss(b.key)} aria-label="Erinnerung schließen" className="cursor-pointer text-white/70 hover:text-white">✕</button>
        </div>
      ))}
    </div>
  )
}
