// Switch profiling: on by default for this diagnostic build; set localStorage['ds-bot:profile'] = '0' and reload to turn it off.
// Records React Profiler timings for ds-bot's bubbles and Markdown text, plus the
// time from a conversation click to the summary log (printed once ~1.1s after).
let enabled = true
try {
  enabled = typeof localStorage === 'undefined' || localStorage.getItem('ds-bot:profile') !== '0'
} catch { /* storage unavailable */ }

export const profileEnabled = enabled
try { if (enabled) console.info('[ds-bot:profile] armed (v2)') } catch {}

const stats = new Map()
const recent = []
let windowStart = 0
let summaryTimer = 0

function add(id, duration) {
  let entry = stats.get(id)
  if (entry === undefined) { entry = { count: 0, total: 0, max: 0 }; stats.set(id, entry) }
  entry.count += 1
  entry.total += duration
  if (duration > entry.max) entry.max = duration
}

export function profileRender(id, phase, actualDuration) {
  if (!enabled) return
  add(id, actualDuration)
  const now = typeof performance !== 'undefined' ? performance.now() : 0
  recent.push({ id, phase, ms: Math.round(actualDuration * 10) / 10, at: Math.round(now - windowStart) })
  if (recent.length > 200) recent.shift()
}

export function profileMark(name) {
  if (!enabled) return
  try { performance.mark(name) } catch { /* not supported */ }
}

export function startSwitchProfile(label) {
  if (!enabled) return
  stats.clear()
  recent.length = 0
  windowStart = typeof performance !== 'undefined' ? performance.now() : 0
  profileMark('ds-bot:switch-request')
  if (summaryTimer) clearTimeout(summaryTimer)
  summaryTimer = setTimeout(() => {
    summaryTimer = 0
    const elapsed = typeof performance !== 'undefined' ? performance.now() - windowStart : 0
    const summary = {}
    for (const [id, entry] of stats) {
      summary[id] = {
        count: entry.count,
        totalMs: Math.round(entry.total * 10) / 10,
        maxMs: Math.round(entry.max * 10) / 10,
      }
    }
    profileMark('ds-bot:switch-summary')
    // eslint-disable-next-line no-console
    console.info(`[ds-bot:profile] switch ${label}: ${Math.round(elapsed)}ms`, JSON.stringify(summary), recent.slice(-80))
  }, 1100)
}
