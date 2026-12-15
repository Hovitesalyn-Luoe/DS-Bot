// Gaps around the bubbles of a reply — between the bubbles a blank-line split makes,
// and between the last bubble and the message time — in pixels. Kept per browser like
// the split switch and applied as CSS variables, so every open chat follows at once.
import { useSyncExternalStore } from 'react'
import { STORAGE } from './storage.js'

export const BUBBLE_GAP = Object.freeze({ min: 0, max: 24, step: 1, fallback: 4 })
export const UTIME_GAP = Object.freeze({ min: 0, max: 24, step: 1, fallback: 8 })

function createGap(storageKey, cssVar, { min, max, fallback }) {
  const listeners = new Set()
  let watching = false

  const read = (storage = globalThis.localStorage) => {
    try {
      const raw = storage?.getItem(storageKey)
      if (raw === null || raw === undefined || raw === '') return fallback
      const value = Number(raw)
      if (!Number.isFinite(value)) return fallback
      return Math.min(max, Math.max(min, Math.round(value)))
    } catch {
      return fallback
    }
  }

  const apply = () => {
    if (typeof document === 'undefined' || !document.documentElement) return
    document.documentElement.style.setProperty(cssVar, `${read()}px`)
  }

  const notify = () => {
    apply()
    for (const listener of listeners) listener()
  }

  const set = (value, storage = globalThis.localStorage) => {
    const number = Number(value)
    const next = Math.min(max, Math.max(min, Math.round(Number.isFinite(number) ? number : fallback)))
    try { storage?.setItem(storageKey, String(next)) } catch { /* storage unavailable */ }
    notify()
  }

  const subscribe = (listener) => {
    listeners.add(listener)
    if (!watching && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      watching = true
      window.addEventListener('storage', (event) => {
        if (event.key === null || event.key === storageKey) notify()
      })
    }
    return () => { listeners.delete(listener) }
  }

  const use = () => useSyncExternalStore(subscribe, () => read(), () => fallback)

  apply()
  return { read, set, use }
}

const bubble = createGap(STORAGE.bubbleGap, '--bt-bubble-gap', BUBBLE_GAP)
const utime = createGap(STORAGE.utimeGap, '--bt-utime-gap', UTIME_GAP)

export const bubbleGap = bubble.read
export const setBubbleGap = bubble.set
export const useBubbleGap = bubble.use
export const utimeGap = utime.read
export const setUtimeGap = utime.set
export const useUtimeGap = utime.use
