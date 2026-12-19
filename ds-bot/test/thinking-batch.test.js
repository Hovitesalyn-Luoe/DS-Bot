import test from 'node:test'
import assert from 'node:assert/strict'
import { THINKING_BATCH_SIZE, createThinkingBatcher } from '../src/client/thinking-batch.js'

const tick = () => new Promise(resolve => setTimeout(resolve, 0))

test('asks made in one tick become one batch request and each caller gets its own answer', async () => {
  const sends = []
  const fetchThinkingMs = createThinkingBatcher(async (payload) => {
    sends.push(payload)
    return { turns: { 1: 1000, 3: 3000 } }
  })
  const answers = await Promise.all([fetchThinkingMs('s', 1), fetchThinkingMs('s', 2), fetchThinkingMs('s', 3), fetchThinkingMs('s', 1)])
  assert.deepEqual(answers, [1000, undefined, 3000, 1000])
  assert.deepEqual(sends, [{ sessionId: 's', turns: [1, 2, 3] }])
})

test('more than a batch goes out in 64-turn chunks and another session gets its own batch', async () => {
  const sends = []
  const fetchThinkingMs = createThinkingBatcher(async (payload) => {
    sends.push(payload)
    const turns = {}
    for (const turn of payload.turns) turns[turn] = turn
    return { turns }
  })
  const turns = Array.from({ length: THINKING_BATCH_SIZE + 1 }, (_, index) => index + 1)
  const answers = await Promise.all(turns.map(turn => fetchThinkingMs('s', turn)))
  assert.deepEqual(answers, turns)
  assert.deepEqual(sends.map(send => send.turns.length), [THINKING_BATCH_SIZE, 1])
  void fetchThinkingMs('other', 7)
  await tick()
  assert.deepEqual(sends.at(-1), { sessionId: 'other', turns: [7] })
})

test('an older host that answers a batch with null falls back to single-turn asks', async () => {
  const sends = []
  const fetchThinkingMs = createThinkingBatcher(async (payload) => {
    sends.push(payload)
    if (payload.turns !== undefined) return null
    return payload.turn === 2 ? { ms: 2000 } : {}
  })
  const answers = await Promise.all([fetchThinkingMs('s', 1), fetchThinkingMs('s', 2)])
  assert.deepEqual(answers, [undefined, 2000])
  assert.deepEqual(sends, [
    { sessionId: 's', turns: [1, 2] },
    { sessionId: 's', turn: 1 },
    { sessionId: 's', turn: 2 },
  ])
})

test('a failed request resolves undefined and invalid asks never send', async () => {
  let calls = 0
  const fetchThinkingMs = createThinkingBatcher(async () => { calls += 1; throw new Error('offline') })
  assert.equal(await fetchThinkingMs('s', 1), undefined)
  assert.equal(calls, 1)
  assert.equal(await fetchThinkingMs('', 1), undefined)
  assert.equal(await fetchThinkingMs('s', NaN), undefined)
  assert.equal(calls, 1)
})
