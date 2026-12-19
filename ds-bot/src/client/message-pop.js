import { useEffect } from 'react'
import { reducedMotion } from './effects.js'

// A bubble that appears on its own (a sent message, a reply that starts streaming) gets a
// short pop-in. Bubbles that mount together in one batch are a transcript being drawn —
// opening a chat, switching sessions, restoring history — and stay still.
const BATCH_MS = 90
const MAX_SOLO = 3

let batch = null
const noted = new WeakSet()

function flush() {
  const { nodes } = batch
  batch = null
  if (nodes.length > MAX_SOLO) return
  for (const node of nodes) node.setAttribute('data-bt-pop', '')
}

export function usePopIn(ref) {
  useEffect(() => {
    const node = ref.current
    if (!node || noted.has(node) || reducedMotion()) return
    noted.add(node)
    if (batch === null) batch = { nodes: [], timer: setTimeout(flush, BATCH_MS) }
    batch.nodes.push(node)
  }, [])
}
