import { useEffect, useState } from 'react'
import { COLORS } from '../lib/constants.js'
import { fmt } from '../lib/calc.js'
import { Btn, Field, Glass } from './ui.jsx'

const post = (path, body) => fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.status); return j })

/** Einstellungen: Ziel, Aktiv-kcal, Handy-Link/QR, Export/Import, Backups, Reset. */
export function Settings({ os, rem, onClose }) {
  const [info, setInfo] = useState(null)
  const [target, setTarget] = useState(String(os.target))
  const [msg, setMsg] = useState('')
  const load = () => fetch('/api/info').then((r) => (r.ok ? r.json() : Promise.reject())).then(setInfo, () => setInfo(false))
  useEffect(() => {
    load()
    const esc = (e) => e.key === 'Escape' && onClose()
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [onClose])

  const run = async (fn, ok) => { try { await fn(); setMsg(ok); load() } catch (e) { setMsg(`Fehler: ${e.message}`) } }
  const importFile = (e) => {
    const f = e.target.files[0]; e.target.value = ''
    if (!f || !confirm('Import überschreibt die bekannten Daten auf dem Server (vorher wird ein Backup angelegt). Fortfahren?')) return
    run(async () => post('/api/import', JSON.parse(await f.text())), 'Import abgeschlossen – Geräte gleichen sich ab.')
  }
  const link = info?.links?.[0]

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-label="Einstellungen" className="my-4 flex w-full max-w-2xl flex-col gap-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="mono text-lg font-bold tracking-[.16em] text-cyan">EINSTELLUNGEN</h2>
          <Btn onClick={onClose} className="mono !text-xs">SCHLIESSEN · ESC</Btn>
        </div>
        {msg && <p className="mono rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white/85" role="status">{msg}</p>}

        <Glass title="Ziel & Verbrauch" accent={COLORS.cyan}>
          <div className="flex items-end gap-2">
            <Field label="Zielgewicht" unit="kg" value={target} onChange={setTarget} step="0.5" />
            <Btn color={COLORS.emerald} active onClick={() => { os.actions.setTarget(parseFloat(target.replace(',', '.'))); setMsg('Zielgewicht gespeichert (muss unter dem aktuellen Gewicht liegen).') }}>Speichern</Btn>
          </div>
          <label className="flex flex-col gap-1 text-xs text-white/75">Aktivverbrauch: {fmt(os.activeKcal)} kcal
            <input type="range" min={1000} max={3200} step={50} value={os.activeKcal} onChange={(e) => os.actions.setActiveKcal(+e.target.value)} />
          </label>
        </Glass>

        <Glass title="Erinnerungen (nur dieses Gerät)" accent={COLORS.amber}>
          <div className="flex flex-col gap-2 text-sm text-white/85">
            {[['on', 'Erinnerungen als Banner (Blockstart, Wasser, Curfew 21:30, Pharma fällig)'], ['sound', 'Signalton'], ['speech', 'Sprachansage']].map(([k, l]) => (
              <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={rem.prefs[k]} onChange={(e) => rem.setPrefs({ ...rem.prefs, [k]: e.target.checked })} className="size-4" />{l}</label>
            ))}
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={rem.prefs.notify} disabled={!window.isSecureContext} className="size-4"
                onChange={async (e) => { const on = e.target.checked && (Notification.permission === 'granted' || (await Notification.requestPermission()) === 'granted'); rem.setPrefs({ ...rem.prefs, notify: on }) }} />
              Browser-Benachrichtigung {window.isSecureContext ? '' : '(nur über localhost/HTTPS – auf dem Handy per http://IP nicht möglich)'}
            </label>
          </div>
          <p className="text-[11px] text-white/55">Ton und Sprache sind nachts und im Dimm-Modus stumm. Ruhezeit 22:00–05:30.</p>
        </Glass>

        <Glass title="Handy & Health-Export" accent={COLORS.emerald}>
          {info === null && <p className="text-xs text-white/60">lädt …</p>}
          {info === false && <p className="text-xs text-amber">Kein Server erreichbar (Modus LOKAL) – Handy-Link, Export und Backups brauchen den Hub-Server.</p>}
          {info && (link ? (
            <div className="flex flex-wrap items-center gap-4">
              <img src={`/api/qr.svg?text=${encodeURIComponent(link)}`} alt="QR-Code zum Öffnen auf dem Handy" className="size-32 rounded-lg bg-white" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-xs text-white/80">
                <span>Im selben WLAN öffnen:</span><code className="mono break-all text-cyan">{link}</code>
                <span className="mt-1">Health Auto Export (POST, Header <code className="mono">x-token</code>):</span>
                <code className="mono break-all text-cyan">{info.healthExport[0]}</code><code className="mono break-all text-white/70">{info.token}</code>
              </div>
            </div>
          ) : <p className="text-xs text-white/60">Keine WLAN-Adresse gefunden.</p>)}
          {info && <p className="text-[11px] text-white/55">Whoop-MCP: {info.whoop?.connected ? `verbunden${info.whoop.test ? ' (TEST)' : ''}` : `nicht verbunden${info.whoop?.error ? ` – ${info.whoop.error}` : ''}`}</p>}
        </Glass>

        <Glass title="Daten & Backups" accent={COLORS.magenta}>
          <div className="flex flex-wrap gap-2">
            <a href="/api/export" download className="cursor-pointer rounded-xl border border-white/20 px-3 py-2 text-[13px] font-semibold hover:border-cyan">Exportieren (JSON)</a>
            <label className="cursor-pointer rounded-xl border border-white/20 px-3 py-2 text-[13px] font-semibold hover:border-cyan">Importieren …<input type="file" accept="application/json" className="sr-only" onChange={importFile} /></label>
            <Btn color={COLORS.crimson} onClick={() => confirm('Heutige Tageswerte (Schritte, Blöcke, Mahlzeiten, Wasser) zurücksetzen?') && (os.actions.resetDay(), setMsg('Tageswerte zurückgesetzt.'))}>Tageswerte zurücksetzen</Btn>
          </div>
          <p className="text-[11px] text-white/55">Der Server sichert täglich automatisch (14 Tage). Wiederherstellen legt vorher ein weiteres Backup an.</p>
          {info?.backups?.length ? (
            <ul className="mono flex flex-col gap-1 text-xs">
              {info.backups.map((b) => (
                <li key={b} className="flex items-center justify-between gap-2 border-t border-white/10 py-1"><span>{b.replace('state-', '').replace('.json', '')}</span>
                  <Btn onClick={() => confirm(`Zustand aus ${b} wiederherstellen?`) && run(() => post('/api/backups/restore', { name: b }), `Wiederhergestellt: ${b}`)} className="!px-2 !py-0.5 !text-[11px]">Wiederherstellen</Btn></li>
              ))}
            </ul>
          ) : null}
        </Glass>
      </div>
    </div>
  )
}
