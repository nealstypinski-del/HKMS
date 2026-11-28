// Regelbasiertes Tages-Briefing (rein, ohne Abhängigkeiten – läuft im Browser und im Server).
// Planhinweis, kein medizinischer Rat. Später kann /api/coach/briefing dieselbe Eingabe an die Claude-API geben.
const de = (n, k = 1) => Number(n).toFixed(k).replace('.', ',')
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null)

/**
 * @param {{ recovery?:number|null, sleepH?:number|null, deltaKg?:number|null, streak?:number, yesterday?:{steps?:number,kcal?:number,protein?:number}|null, pharmaDueIn?:number|null }} ctx
 * @returns {{ headline:string, lines:string[], note:string, source:'regel' }}
 */
export function buildBriefing(ctx = {}) {
  const rec = num(ctx.recovery), sleep = num(ctx.sleepH), delta = num(ctx.deltaKg), y = ctx.yesterday ?? null
  const lines = []
  let headline
  if (rec == null) { headline = 'Keine Erholungsdaten – Plan nach Gefühl'; lines.push('Whoop liefert noch keine Erholung: Plan wie vorgesehen, Belastung nach Befinden steuern.') }
  else if (rec >= 67) { headline = `Erholung ${Math.round(rec)} % – volle Last`; lines.push('Grün: 30.000 Schritte und CrossFit wie geplant.') }
  else if (rec >= 34) { headline = `Erholung ${Math.round(rec)} % – Plan halten, moderat`; lines.push('Gelb: Plan halten, Intensität moderat, Wasser ≥ 5 L und früh ins Bett.') }
  else { headline = `Erholung ${Math.round(rec)} % – Last senken`; lines.push('Rot: Walk statt hartem Training, Wasser-Joker erwägen, Schlaf hat Vorrang.') }
  if (sleep != null && sleep < 6) lines.push(`Nur ${de(sleep)} Std Schlaf: heute Curfew strikt einhalten, keine späten Märsche.`)
  else if (sleep != null && sleep < 7) lines.push(`${de(sleep)} Std Schlaf (Ziel 7): Curfew um 22:00 ernst nehmen.`)
  if (y && num(y.steps) != null && y.steps < 24000) lines.push(`Gestern ${Math.round(y.steps).toLocaleString('de-DE')} Schritte: Block 1 früh starten, damit der Tag nicht kompensiert werden muss.`)
  else if (y && num(y.kcal) > 1400) lines.push(`Gestern ${Math.round(y.kcal)} kcal (Limit 1.400): Mahlzeiten heute vorplanen.`)
  if (delta != null && delta > 1.5) lines.push(`${de(delta)} kg über SOLL-Pfad: keine Blöcke verpassen, Intake ≤ 1.400 kcal.`)
  else if (delta != null && delta <= 0.5) lines.push('Gewicht im Plan – Kurs halten.')
  if (num(ctx.pharmaDueIn) != null && ctx.pharmaDueIn <= 0) lines.push('Pharma-Gabe laut deinem Protokoll fällig (Rückfragen zur Dosis an Ärztin/Arzt).')
  if ((ctx.streak ?? 0) >= 3) lines.push(`Streak ${ctx.streak} Tage – heute halten.`)
  return { headline, lines: lines.slice(0, 5), note: 'Planhinweis aus deinen Daten, kein medizinischer Rat.', source: 'regel' }
}
