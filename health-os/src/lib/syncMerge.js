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
