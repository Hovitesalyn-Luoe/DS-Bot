// One `window` resize listener shared by every module that only needs to know the
// window changed size. The real listener is attached when the first subscriber arrives
// and removed after the last leaves, so nothing listens when no view needs it.
const listeners = new Set()
let attached = false

function onResize(event) {
  for (const listener of [...listeners]) {
    try {
      listener(event)
    } catch (error) {
      // Keep one failing subscriber from starving the others; report it like an
      // uncaught listener error would be reported.
      setTimeout(() => { throw error }, 0)
    }
  }
}

// Returns the unsubscribe function.
export function onWindowResize(listener) {
  listeners.add(listener)
  if (!attached && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('resize', onResize)
    attached = true
  }
  let released = false
  return () => {
    if (released) return
    released = true
    listeners.delete(listener)
    if (listeners.size === 0 && attached) {
      attached = false
      window.removeEventListener('resize', onResize)
    }
  }
}
