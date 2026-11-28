// Schlüssel, die zwischen Geräten synchronisiert werden (Server nutzt dieselbe Liste für Import-Prüfung).
export const SYNCED = new Set(['weight', 'weightLog', 'dose', 'measure', 'activeKcal', 'xpLedger', 'daily', 'targetKg', 'health', 'days', 'pharmaLog', 'healthMeta', 'weightSrc'])

// Abgleich lokal ↔ Server: je Schlüssel gewinnt der neuere Zeitstempel (ts).
// Gleicher ts oder auf beiden Seiten leer: nichts tun.
export function decideSync(keys, local, server) {
  const pull = [], push = []
  for (const k of keys) {
    const l = local[k], s = server[k]
    if (s && (!l || s.ts > l.ts)) pull.push(k)
    else if (l && (!s || l.ts > s.ts)) push.push(k)
  }
  return { pull, push }
}
