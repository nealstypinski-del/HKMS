// UI-Audit gegen einen laufenden Server: node scripts/audit-ui.mjs [baseUrl] [overflow|text|all]
// Meldet je Ansicht und Gerätebreite horizontalen Überlauf, zu kleine Touch-Ziele und zu kleine/kontrastarme Texte.
import { chromium } from 'playwright-core'

const BASE = process.argv[2] || 'http://localhost:8787'
const WHAT = process.argv[3] || 'all'
const VIEWS = ['hq', 'analyse', 'history', 'week', 'pharma', 'training']
const WIDTHS = [[390, 844], [430, 932]]

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined })
let bad = 0
for (const [w, h] of WIDTHS) for (const view of VIEWS) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true })
  await ctx.addInitScript((v) => localStorage.setItem('nhos2076:view', JSON.stringify(v)), view)
  const p = await ctx.newPage()
  await p.goto(`${BASE}/?t=12:20`); await p.waitForTimeout(2200)
  const r = await p.evaluate(([W, what]) => {
    const out = { over: [], touch: [], small: [], contrast: [] }
    const cv = document.createElement('canvas'); cv.width = cv.height = 1
    const cx = cv.getContext('2d', { willReadFrequently: true })
    const rgba = (c) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); return [...cx.getImageData(0, 0, 1, 1).data] } // beliebiges CSS-Farbformat → [r,g,b,a]
    const lum = ([r, g, b]) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
    const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 128) return c } return [4, 6, 10, 255] }
    for (const el of document.querySelectorAll('body *')) {
      const cs = getComputedStyle(el), b = el.getBoundingClientRect()
      if (cs.display === 'none' || cs.visibility === 'hidden' || b.width === 0) continue
      if (b.right > W + 1 && !el.closest('.levelup') && !el.closest('[class*="overflow-x-auto"], [class*="overflow-hidden"], svg')) out.over.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} → ${Math.round(b.right)}px`)
      if ((el.tagName === 'BUTTON' || el.tagName === 'A' || el.tagName === 'INPUT') && el.type !== 'range' && (b.height < 40 || b.width < 40) && b.width > 0) out.touch.push(`${el.tagName.toLowerCase()} "${(el.innerText || el.getAttribute('aria-label') || el.placeholder || el.name || String(el.className).slice(0, 40)).slice(0, 40)}" ${Math.round(b.width)}×${Math.round(b.height)}`)
      const txt = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
      if (txt && !el.closest('svg')) {
        const fs = parseFloat(cs.fontSize)
        if (fs < 11) out.small.push(`${fs}px "${el.textContent.trim().slice(0, 24)}"`)
        const bgc = bgOf(el), fc = rgba(cs.color), al = fc[3] / 255
        const mix = [0, 1, 2].map((i) => fc[i] * al + bgc[i] * (1 - al)) // Vordergrund mit Transparenz über den Hintergrund
        const L1 = lum(mix), L2 = lum(bgc), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)
        if (ratio < 4.5 && fc[3] > 40) out.contrast.push(`${ratio.toFixed(1)} "${el.textContent.trim().slice(0, 24)}"`)
      }
    }
    return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...new Set(v)]]))
  }, [w, WHAT])
  const scrollW = await p.evaluate(() => document.documentElement.scrollWidth)
  const lines = []
  if (WHAT !== 'text') { if (scrollW > w) lines.push(`Seite scrollt horizontal: ${scrollW}px > ${w}px`); if (r.over.length) lines.push(`Überlauf: ${r.over.slice(0, 5).join(' | ')}`); if (r.touch.length) lines.push(`Touch < 40px (${r.touch.length}): ${r.touch.slice(0, 4).join(' | ')}`) }
  if (WHAT !== 'overflow') { if (r.small.length) lines.push(`Text < 11px (${r.small.length}): ${r.small.slice(0, 4).join(' | ')}`); if (r.contrast.length) lines.push(`Kontrast < 4,5 (${r.contrast.length}): ${r.contrast.slice(0, 4).join(' | ')}`) }
  console.log(`${w}×${h} ${view}: ${lines.length ? '\n  ' + lines.join('\n  ') : 'ok'}`)
  bad += lines.length
  await ctx.close()
}
await browser.close()
process.exit(bad ? 1 : 0)
