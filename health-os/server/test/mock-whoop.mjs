// Mini-Whoop-MCP für Tests/Demos: node server/test/mock-whoop.mjs (stdio). In whoop-mcp.config.json als command/args eintragen.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'

const s = new McpServer({ name: 'mock-whoop', version: '0' })
const j = (o) => ({ content: [{ type: 'text', text: JSON.stringify(o) }] })
const ago = (d) => new Date(Date.now() - d * 864e5).toISOString()
s.registerTool('whoop_get_recovery', { description: 'r' }, async () => j({ records: [0, 1, 2].map((i) => ({ created_at: ago(i), score: { recovery_score: 71 - i, hrv_rmssd_milli: 64 + i, resting_heart_rate: 55, spo2_percentage: 97 } })) }))
s.registerTool('whoop_get_sleep', { description: 's' }, async () => j({ records: [0, 1, 2, 3, 4, 5, 6].map((i) => ({ end: ago(i), score: { respiratory_rate: 14.8, stage_summary: { total_slow_wave_sleep_time_milli: 36e5 * 1.5, total_rem_sleep_time_milli: 36e5 * 1.8, total_light_sleep_time_milli: 36e5 * (3.5 + i / 10) } } })) }))
s.registerTool('whoop_get_workouts', { description: 'w' }, async () => j({ records: [{ id: 'w1', sport_name: 'Functional Fitness', start: ago(0), end: new Date().toISOString(), score: { strain: 12.4, average_heart_rate: 141, kilojoule: 1800 } }] }))
await s.connect(new StdioServerTransport())
