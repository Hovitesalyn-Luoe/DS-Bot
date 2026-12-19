// Pure-JS bounded LRU helpers with no React dependency so Node build scripts
// (e.g. app/scripts/start-assets.mjs) can import pure client modules like characters.js
// without ds-bot/node_modules installed.

export function lruGet(map, key) {
  if (!map.has(key)) return undefined
  const value = map.get(key)
  map.delete(key)
  map.set(key, value)
  return value
}

export function lruSet(map, key, value, max) {
  if (map.has(key)) map.delete(key)
  map.set(key, value)
  while (map.size > max) map.delete(map.keys().next().value)
}

// Bounded LRU for pure text computations, keyed by the text itself. Values are
// shared between callers, so they must be treated as read-only. Evicts by entry
// count and by total key length so long messages cannot pin unbounded memory.
export function createTextCache(maxChars = 1_500_000, maxEntries = 400) {
  const map = new Map()
  let chars = 0
  return function cachedText(key, compute) {
    const hit = map.get(key)
    if (hit !== undefined) {
      map.delete(key)
      map.set(key, hit)
      return hit.value
    }
    const value = compute()
    map.set(key, { value, weight: key.length })
    chars += key.length
    while (map.size > maxEntries || (chars > maxChars && map.size > 1)) {
      const oldest = map.keys().next().value
      chars -= map.get(oldest).weight
      map.delete(oldest)
    }
    return value
  }
}
