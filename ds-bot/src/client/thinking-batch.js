// Every settled Thinking row asks for its own turn's thinking time on mount: opening a
// long chat used to fire one `thinking` request per turn. Collect the asks of one tick
// into one batch request (64 turns a call) and hand each turn's answer to its callers,
// like `session-mentions.js` does for mentions.
export const THINKING_BATCH_SIZE = 64

// `send(payload)` resolves the host's answer to a `thinking` request:
// `{ turns: { [turn]: ms } }` for a batch, or `null` from a host that only knows the
// single `{ turn }` form (that host answered the batch request with null).
export function createThinkingBatcher(send) {
  const batches = new Map()

  const runGroup = async (sessionId, turns, done) => {
    let value
    try {
      value = await send({ sessionId, turns })
    } catch {
      value = undefined
    }
    if (value === null) {
      await Promise.all(turns.map(async (turn) => {
        let single
        try {
          single = await send({ sessionId, turn })
        } catch {
          single = undefined
        }
        done(turn, single?.ms)
      }))
      return
    }
    const byTurn = value?.turns
    const known = byTurn !== null && typeof byTurn === 'object' ? byTurn : null
    for (const turn of turns) {
      const ms = known !== null && Object.prototype.hasOwnProperty.call(known, turn) ? known[turn] : undefined
      done(turn, typeof ms === 'number' ? ms : undefined)
    }
  }

  return function fetchThinkingMs(sessionId, turn) {
    if (typeof sessionId !== 'string' || sessionId === '' || typeof turn !== 'number' || !Number.isFinite(turn)) {
      return Promise.resolve(undefined)
    }
    return new Promise(resolve => {
      let batch = batches.get(sessionId)
      if (batch === undefined) {
        batch = new Map()
        batches.set(sessionId, batch)
        const pending = batch
        queueMicrotask(() => {
          batches.delete(sessionId)
          const turns = [...pending.keys()]
          const done = (answeredTurn, ms) => {
            for (const answer of pending.get(answeredTurn) ?? []) answer(ms)
          }
          for (let at = 0; at < turns.length; at += THINKING_BATCH_SIZE) {
            void runGroup(sessionId, turns.slice(at, at + THINKING_BATCH_SIZE), done)
          }
        })
      }
      const waiting = batch.get(turn) ?? []
      waiting.push(resolve)
      batch.set(turn, waiting)
    })
  }
}
