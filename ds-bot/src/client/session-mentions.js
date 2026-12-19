import { useEffect, useState } from 'react'
import { call } from './api.js'

const batches = new Map()
const resolved = new Map()
const MAX_RESOLVED = 800
const keyOf = (sessionId, seq) => `${sessionId}\u0000${seq}`

function remember(key, value) {
  resolved.set(key, value)
  if (resolved.size > MAX_RESOLVED) resolved.delete(resolved.keys().next().value)
}

function request(sessionId, seq) {
  let batch = batches.get(sessionId)
  if (batch === undefined) {
    batch = new Map()
    batches.set(sessionId, batch)
    const pending = batch
    queueMicrotask(() => {
      batches.delete(sessionId)
      const seqs = [...pending.keys()]
      for (let at = 0; at < seqs.length; at += 64) {
        const group = seqs.slice(at, at + 64)
        void call('session-mentions', { sessionId, seqs: group }).catch(() => undefined).then(records => {
          for (const key of group) {
            const value = records?.[key]
            remember(keyOf(sessionId, key), { sessionId, seq: key, refs: value })
            for (const done of pending.get(key)) done(value)
          }
        })
      }
    })
  }
  return new Promise(resolve => {
    const listeners = batch.get(seq) ?? []
    listeners.push(resolve)
    batch.set(seq, listeners)
  })
}

export function useSessionMentions(sessionId, seq) {
  const key = sessionId && Number.isSafeInteger(seq) ? keyOf(sessionId, seq) : null
  // Mention references never change while a Session lives; keep them across the remount
  // every session switch causes instead of asking the host for the same seqs again.
  const [read, setRead] = useState(() => (key === null ? undefined : resolved.get(key)))
  useEffect(() => {
    if (key === null) return undefined
    const cached = resolved.get(key)
    if (cached !== undefined) {
      setRead(prev => (prev?.sessionId === sessionId && prev?.seq === seq ? prev : cached))
      return undefined
    }
    let current = true
    void request(sessionId, seq).then(refs => { if (current) setRead({ sessionId, seq, refs }) })
    return () => { current = false }
  }, [sessionId, seq, key])
  return read?.sessionId === sessionId && read?.seq === seq ? read?.refs : undefined
}
