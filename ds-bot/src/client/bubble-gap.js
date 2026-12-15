// Gap between the bubbles one reply is split into, in pixels. Kept per browser like
// the split switch and applied as a CSS variable, so every open chat follows at once.
import { useSyncExternalStore } from 'react'
import { STORAGE } from './storage.js'

export const BUBBLE_GAP = Object.freeze({ min: 0, max: 24, step: 1, fallback: 4 })
const listeners = new Set()
let watching = false

export function bubbleGap(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(STORAGE.bubbleGap)
    if (raw === null || raw === undefined || raw === '') return BUBBLE_GAP.fallback
    const value = Number(raw)
    if (!Number.isFinite(value)) return BUBBLE_GAP.fallback
    return Math.min(BUBBLE_GAP.max, Math.max(BUBBLE_GAP.min, Math.round(value)))
  } catch {
    return BUBBLE_GAP.fallback
  }
}

function apply() {
  if (typeof document === 'undefined' || !document.documentElement) return
  document.documentElement.style.setProperty('--bt-bubble-gap', `${bubbleGap()}px`)
}

function notify() {
  apply()
  for (const listener of listeners) listener()
}

export function setBubbleGap(value, storage = globalThis.localStorage) {
  const number = Number(value)
  const next = Math.min(BUBBLE_GAP.max, Math.max(BUBBLE_GAP.min, Math.round(Number.isFinite(number) ? number : BUBBLE_GAP.fallback)))
  try { storage?.setItem(STORAGE.bubbleGap, String(next)) } catch { /* storage unavailable */ }
  notify()
}

function subscribe(listener) {
  listeners.add(listener)
  if (!watching && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    watching = true
    window.addEventListener('storage', (event) => {
      if (event.key === null || event.key === STORAGE.bubbleGap) notify()
    })
  }
  return () => { listeners.delete(listener) }
}

export function useBubbleGap() {
  return useSyncExternalStore(subscribe, () => bubbleGap(), () => BUBBLE_GAP.fallback)
}

apply()
