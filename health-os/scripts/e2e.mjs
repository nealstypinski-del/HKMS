// "npm run e2e": startet den Server mit leerem Testordner und prüft den Sync im echten Browser.
// Browser: PW_CHROMIUM=<Pfad zu chrome> oder einmalig "npx playwright-core install chromium".
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { networkInterfaces, tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const PORT = 18000 + Math.floor(Math.random() * 1000)
const BASE = `http://localhost:${PORT}`
const dir = mkdtempSync(join(tmpdir(), 'nhos-e2e-'))
if (!existsSync('dist/index.html')) spawnSync('npx', ['vite', 'build'], { stdio: 'inherit', shell: process.platform === 'win32' })

const srv = spawn('node', ['server/index.mjs'], { env: { ...process.env, PORT: String(PORT), HEALTH_OS_DATA: dir, WHOOP_MCP_CONFIG: join(dir, 'none.json') }, stdio: 'ignore' })
const state = async () => (await fetch(`${BASE}/api/state`)).json()
const put = (key, v, ts) => fetch(`${BASE}/api/state/${key}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ v, ts }) })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

let browser, failed = 0
const test = async (name, fn) => { try { await fn(); console.log(`  ✓ ${name}`) } catch (e) { failed++; console.log(`  ✗ ${name}\n    ${e.message}`) } }
const page = async (ctx, q = '') => { const p = await ctx.newPage(); await p.goto(`${BASE}/?t=12:20${q}`); await p.waitForTimeout(2500); return p }
const newCtx = () => browser.newContext({ viewport: { width: 1938, height: 811 } })
const sendWeight = async (p, kg) => { await p.locator('input[type=number]').first().fill(String(kg)); await p.getByRole('button', { name: 'Senden' }).click() }

try {
  for (let i = 0; i < 50 && !(await fetch(`${BASE}/api/state`).then((r) => r.ok, () => false)); i++) await sleep(200)
  const old = Date.now() - 10000
  const days = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`2026-09-${String(i + 1).padStart(2, '0')}`, { steps: 20000 + i, kcal: 1300 }]))
  const ledger = { 'steps:2026-09-01': 900, 'cf:2026-09-02': 400 }
  const pharma = [{ id: '1', date: '2026-10-01', ui: 45, note: 'x' }]
  for (const [k, v] of [['days', days], ['xpLedger', ledger], ['pharmaLog', pharma], ['weight', 131]]) await put(k, v, old)

  browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined })
  console.log('\nSync-E2E\n')

  await test('fünf frische Geräte überschreiben keine Serverdaten (Bug 29.10.)', async () => {
    for (let i = 0; i < 5; i++) { const c = await newCtx(); await page(c); await c.close() }
    const s = await state()
    for (const k of Object.keys(days)) assert.deepEqual(s.days.v[k], days[k], `Tag ${k} verändert/verloren`)
    for (const [k, v] of Object.entries(ledger)) assert.equal(s.xpLedger.v[k], v, `XP ${k}`)
    assert.deepEqual(s.pharmaLog.v, pharma)
    assert.equal(s.weight.v, 131)
  })

  await test('zwei Seiten synchronisieren live (SSE)', async () => {
    const [ca, cb] = [await newCtx(), await newCtx()]
    const [a, b] = [await page(ca), await page(cb)]
    await sendWeight(a, 129.3)
    await b.waitForFunction(() => document.body.innerText.includes('129,3'), null, { timeout: 5000 })
    await ca.close(); await cb.close()
  })

  await test('offline: Badge LOKAL, Eingabe bleibt und wird nachgeschoben', async () => {
    const c = await newCtx()
    const p = await c.newPage()
    await p.route('**/api/**', (r) => r.abort())
    await p.goto(`${BASE}/?t=12:20&syncRetry=1500`); await p.waitForTimeout(2500)
    assert.ok((await p.locator('body').innerText()).includes('LOKAL'), 'Badge LOKAL fehlt')
    await sendWeight(p, 127.7)
    await p.unroute('**/api/**')
    await p.waitForFunction(() => !document.body.innerText.includes('LOKAL'), null, { timeout: 8000 })
    await sleep(500)
    assert.equal((await state()).weight.v, 127.7, 'Offline-Eingabe nicht auf dem Server')
    await c.close()
  })

  await test('Export → Import stellt Zustand her, legt Backup an, lehnt Fremdformate ab', async () => {
    const exported = await (await fetch(`${BASE}/api/export`)).json()
    await put('weight', 100, Date.now())
    const post = (path, body) => fetch(`${BASE}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    assert.equal((await post('/api/import', exported)).status, 200)
    assert.equal((await state()).weight.v, exported.weight.v)
    const backups = await (await fetch(`${BASE}/api/backups`)).json()
    assert.ok(backups.some((b) => b.endsWith('-vorimport.json')), 'kein Vorimport-Backup')
    assert.equal((await post('/api/import', { evil: 1 })).status, 400)
    assert.equal((await post('/api/backups/restore', { name: '../../etc/passwd' })).status, 400)
  })

  await test('Health-Export: Gewicht + Schritte erscheinen live, Badge AUTO HEALTH', async () => {
    const c = await newCtx()
    const p = await page(c)
    const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const body = { data: { metrics: [{ name: 'weight_body_mass', units: 'kg', data: [{ date: `${day} 06:30:00 +0100`, qty: 126.4 }] }, { name: 'step_count', units: 'count', data: [{ date: `${day} 00:00:00 +0100`, qty: 12345 }] }] } }
    assert.equal((await fetch(`${BASE}/api/health-export`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).status, 200)
    await p.waitForFunction(() => document.body.innerText.includes('126,4') && document.body.innerText.includes('12.345'), null, { timeout: 6000 })
    assert.ok((await p.locator('body').innerText()).includes('AUTO HEALTH'))
    assert.ok((await state()).healthMeta.v.at > 0)
    await c.close()
  })

  await test('Erinnerung: Banner zur Blockzeit, nur einmal je Tag', async () => {
    const c = await newCtx()
    const p = await c.newPage()
    await p.goto(`${BASE}/?t=06:05`); await p.waitForTimeout(2500)
    assert.ok((await p.getByRole('status').filter({ hasText: 'Block 1' }).count()) === 1, 'Banner Block 1 fehlt')
    await p.reload(); await p.waitForTimeout(2500)
    assert.equal(await p.getByRole('status').filter({ hasText: 'Block 1' }).count(), 0, 'Banner kam erneut')
    await c.close()
  })

  await test('Tastatur: Pfeiltasten wechseln Tabs, Einstellungen fangen den Fokus und geben ihn zurück', async () => {
    const c = await newCtx()
    const p = await page(c)
    await p.getByRole('tab', { name: 'HQ' }).focus()
    await p.keyboard.press('ArrowRight')
    await p.waitForFunction(() => document.querySelector('[role=tab][aria-selected=true]')?.textContent === 'ANALYSE')
    const gear = p.getByRole('button', { name: 'Einstellungen' })
    await gear.focus(); await p.keyboard.press('Enter')
    await p.getByRole('dialog', { name: 'Einstellungen' }).waitFor()
    for (let i = 0; i < 40; i++) await p.keyboard.press('Tab')
    assert.ok(await p.evaluate(() => !!document.activeElement.closest('[role=dialog]')), 'Fokus ist aus dem Dialog entwichen')
    await p.keyboard.press('Escape')
    await p.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Einstellungen')
    await c.close()
  })

  await test('XP-Feed: kein Flut-Eintrag beim Abgleich, echter Zuwachs erscheint; kein falscher Level-Up', async () => {
    const c = await newCtx()
    const p = await page(c)
    const feed = () => p.evaluate(() => JSON.parse(localStorage.getItem('nhos2076:xpFeed') || '[]'))
    assert.equal((await feed()).length, 0, 'Abgleich erzeugte XP-Feed-Einträge')
    assert.equal(await p.locator('.levelup').count(), 0, 'falscher Level-Up auf neuem Gerät')
    await p.getByRole('button', { name: '+1.000', exact: true }).first().click()
    await p.waitForTimeout(600)
    assert.ok((await feed()).some((x) => x.label === 'Schritte' && x.xp >= 50), 'Schritte-XP fehlt im Feed')
    await c.close()
  })

  await test('Briefing: Endpunkt antwortet, Zeile unter der Befehlszeile erscheint', async () => {
    const r = await (await fetch(`${BASE}/api/coach/briefing`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ recovery: 80 }) })).json()
    assert.match(r.headline, /volle Last/)
    const c = await newCtx()
    const p = await page(c)
    await p.getByText(/Tages-Briefing:/).waitFor({ timeout: 5000 })
    await c.close()
  })

  await test('LAN-Zugriff ohne Token → 401, mit Token → 200', async (t) => {
    const ip = Object.values(networkInterfaces()).flat().find((i) => i && i.family === 'IPv4' && !i.internal)?.address
    if (!ip) return console.log('    (keine LAN-Adresse, übersprungen)')
    const url = `http://${ip}:${PORT}/api/state`
    assert.equal((await fetch(url)).status, 401)
    const token = readFileSync(join(dir, 'token.txt'), 'utf8').trim()
    assert.equal((await fetch(url, { headers: { 'x-token': token } })).status, 200)
  })
} finally {
  await browser?.close(); srv.kill(); await sleep(300); rmSync(dir, { recursive: true, force: true })
}
console.log(failed ? `\n${failed} Test(s) fehlgeschlagen\n` : '\nAlle Tests bestanden\n')
process.exit(failed ? 1 : 0)
