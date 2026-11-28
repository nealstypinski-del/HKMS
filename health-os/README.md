# NEAL HEALTH OS 2076

React 19 + Tailwind 4 + Recharts Command Center (4-Spalten-HUD, bis 32:9).

```bash
npm install
npm start          # Frontend bauen + Hub-Server auf :8787 (Windows: start.bat per Doppelklick)
npm run start:dev  # Entwicklung: Server + Vite mit Hot-Reload (:5173)
npm run doctor     # Whoop-MCP prüfen
npm test
```

## Betrieb (Windows-PC, Handy im WLAN)
`start.bat` (oder `npm start`) baut das Frontend bei Bedarf und startet den **Hub-Server** auf Port 8787. Er speichert alle Eingaben in `data/state.json`
(Last-Write-Wins je Schlüssel) und verteilt Änderungen live per SSE – Handy und Wandmonitor zeigen dieselben Daten. Das Server-Fenster zeigt die WLAN-Adresse als Link und QR-Code (mit Zugriffstoken, wird als Cookie gemerkt).
Ohne Server arbeitet die App lokal weiter (Badge „LOKAL“) und gleicht später ab.

- Autostart beim Login: `powershell -ExecutionPolicy Bypass -File scripts\autostart.ps1`
- Handy im WLAN erlauben (als Administrator): `powershell -ExecutionPolicy Bypass -File scripts\firewall.ps1` – **nicht** im Router ins Internet freigeben (kein TLS).
- Entwicklung: `npm run start:dev` (Server + Vite mit Hot-Reload), `npm test`.

## Schritte per iPhone („Health Auto Export“)
In der App eine **REST-API-Automation** anlegen: URL `http://<PC-IP>:8787/api/health-export`, Methode POST, Header `x-token: <Token aus dem Server-Fenster / data/token.txt>`,
Format JSON, Metriken **Step Count**, **Body Mass/Weight** (wird als Gewicht übernommen), optional Active Energy, Resting Heart Rate, Aggregation nach Tag. Die App zeigt die Schritte mit Badge „AUTO HEALTH“; Teil-Lieferungen senken den Tageswert nie.
Test ohne iPhone: `curl -X POST -H "x-token: <Token>" -H "Content-Type: application/json" --data @server/test/fixtures/health-export.json http://localhost:8787/api/health-export`

## Whoop-MCP anbinden
Der Server startet deinen bestehenden `whoop-ai-mcp` Server (stdio) und ruft `whoop_get_recovery`, `whoop_get_sleep`, `whoop_get_workouts` auf.

1. Auf dem Windows-PC: `powershell -ExecutionPolicy Bypass -File scripts\find-whoop-mcp.ps1`
   durchsucht Claude-Desktop-/Claude-Code-/Cursor-Configs nach einem Whoop-Eintrag und schreibt `whoop-mcp.config.json`.
2. Oder `whoop-mcp.config.example.json` nach `whoop-mcp.config.json` kopieren und anpassen (Datei ist gitignored, enthält Secrets).
3. **`npm run doctor`** prüft Start, Tools und Antwortformate, legt in `samples/` die *Struktur* der Antworten ab (keine Messwerte) und zeigt je Tool, **welche Felder die App erkennt und welche fehlen**. Die Normalisierer verstehen API-v1, flache und camelCase-Antworten sowie Liste unter einem Schlüssel; fehlen Felder, steht das im MCP-Log.
   Zum Ausprobieren ohne Whoop: `server/test/mock-whoop.mjs` als `command`/`args` eintragen (wird als TEST gekennzeichnet).

Ohne laufenden Server zeigt das UI „OFFLINE“ und den letzten Cache bzw. gekennzeichnete Demo-Werte.

## Struktur
- `src/lib/calc.js` – reine Logik: Auto-Rebalance (`planBlocks`), KFA, Massenmodell, Retatrutid, XP, Command-Banner
- `src/hooks/` – `useHealthOS` (Gesamtzustand, localStorage), `useAutoRebalance`, `useWhoop`
- `src/mcp/whoopClient.js` – Normalisierer (Recovery/Sleep/Workouts → XP)
- `server/` – `index.mjs` (HTTP, SSE, Token, statisches Frontend), `store.mjs` (JSON-Store, LWW), `whoop.mjs` (MCP-Client), `healthExport.mjs` (Parser)
- `src/lib/sync.js` – lokaler Cache ↔ Server-Abgleich

`?t=HH:MM` in der URL überschreibt die Uhrzeit (Test des Command-Banners).

## Ansichten
- **HQ** (Entwurf Bild 3): Herkules-HQ-Artwork als Hintergrund, HUD-Karten schweben darüber; Raum-Hotspots öffnen Detail-Panels.
- **Analyse** (Entwurf Bild 4): Mission-Panel, Heute im Soll, Prognose, 7-Tage-Trend, Block-Tabelle.
- Ab Seitenverhältnis 2:1 wird die Oberfläche auf die Bildschirmhöhe skaliert (kein Scrollen), darunter gestapelt.

### Hub-Artwork tauschen
`public/hub.webp` ersetzen, `ART_RATIO` und die Raum-Koordinaten (Prozent des Bildes) in `src/lib/hubConfig.js` anpassen.
Das aktuelle Bild wurde per `python3 scripts/crop-hub-art.py <screenshot> public/hub.webp` aus dem Entwurf geschnitten (Platzhalter-Qualität).

## Modi & Tests per URL
- **Nacht/Curfew:** ab 21:30 warm gedimmt, 22:00–05:30 Nachtruhe-Bildschirm (Berühren = 30 s Dashboard). Test: `?mode=dim` / `?mode=night`.
- **Burn-in-Schutz:** nach 5 Min ohne Eingabe wandert das Bild minütlich ±8 px und dimmt leicht. Test: `?idle=1`.
- **Uhrzeit überschreiben:** `?t=HH:MM` (z. B. `?t=22:10`).
- **Level-Up:** einmalig je Gerät beim Anstieg des Levels; wird erst nach dem Server-Abgleich geprüft.
- Vor dem ersten Server-Abgleich schreibt die App keine abgeleiteten Werte (Snapshot, XP-Ledger), damit ein frisches Gerät Serverdaten nicht überschreibt.

## Einstellungen (⚙ in der Kopfzeile)
Zielgewicht, Aktiv-kcal, Handy-Link mit QR-Code, Health-Export-Adresse + Token, JSON-Export/-Import, Backups wiederherstellen, Tageswerte zurücksetzen.
Der Server sichert `data/state.json` stündlich nach `data/backups/state-<Tag>.json` (14 Tage); Import und Wiederherstellen legen vorher selbst ein Backup an.

Zeitstempel mit Offset ≠ 0 (z. B. `+0100`) gelten als Handy-Lokaltag; `Z`/`+0000` wird in die Zeitzone des PCs umgerechnet (`"timezone": "Europe/Berlin"` in `whoop-mcp.config.json` überschreibt). Kommt tagsüber (06–22 Uhr) länger als 6 Std nichts, zeigt die Kopfzeile „HEALTH ⚠ SEIT n STD“.

## Erinnerungen
Pro Gerät (⚙ → Erinnerungen): Banner zu Blockstarts (06:00 / 13:30 / 17:30, nur wenn offen), Wasser-Takt (alle 90 Min, wenn hinter dem Soll-Pfad), Curfew 21:30 und fälliger Pharma-Gabe (aus deinem Protokoll, 08:00). Optional Signalton und Sprachansage; nachts/gedimmt stumm.
**Browser-Benachrichtigungen** erlauben Browser nur über `localhost` oder HTTPS – auf dem Handy per `http://<PC-IP>` geht daher nur Banner/Ton/Sprache.

## Qualität & Barrierefreiheit
- `npm run audit -- http://localhost:8787 [overflow|text]` (Server läuft): prüft bei 390/430 px alle Ansichten auf horizontalen Überlauf, Touch-Ziele < 40 px, Text < 11 px und Kontrast < 4,5 : 1. Stand: sauber.
- Tastatur: Pfeiltasten wechseln die Tabs, Dialoge (Einstellungen, Räume) halten den Fokus, Esc schließt und gibt den Fokus zurück; sichtbarer Fokus-Ring.
- Royal-Blau ist zugunsten des Kontrasts etwas heller (`#2F8CFF` statt `#007AFF`). Nicht-HQ-Ansichten und Einstellungen werden erst bei Bedarf geladen (Haupt-Bundle 362 → 337 kB).

## Tages-Briefing
Unter der Befehlszeile (HQ) und in der Wochen-Ansicht: kurzer, regelbasierter Planhinweis aus Erholung, Schlaf, Abstand zum SOLL-Pfad, gestrigem Tag, Streak und fälliger Pharma-Gabe – **kein medizinischer Rat**. Ohne echte Whoop-Daten (Demo) wird keine Erholung behauptet.
`/api/coach/briefing` (POST, kompakter Kontext als JSON) liefert dieselbe Logik; hier lässt sich später die Claude-API einhängen (`source: 'claude'`), ohne den Client zu ändern.
