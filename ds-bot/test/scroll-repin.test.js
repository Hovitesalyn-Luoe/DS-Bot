import test from 'node:test'
import assert from 'node:assert/strict'
import { NEAR_BOTTOM_PX, REPIN_GAP_MS, shouldRepin } from '../src/client/scroll-repin.js'

const base = { top: 980, previousTop: 970, floor: 1000, following: 'false', now: 10_000, lastRepin: 0 }

test('re-pins when the reader scrolls down into the near-bottom band while unpinned', () => {
  assert.equal(shouldRepin(base), true)
  assert.equal(shouldRepin({ ...base, top: 1000 - NEAR_BOTTOM_PX }), true)
})

test('does not pull a reader who is scrolling up', () => {
  assert.equal(shouldRepin({ ...base, previousTop: 995 }), false)
  assert.equal(shouldRepin({ ...base, previousTop: 980 }), false)
})

test('does nothing while DSH is still following or below the band', () => {
  assert.equal(shouldRepin({ ...base, following: 'true' }), false)
  assert.equal(shouldRepin({ ...base, following: null }), false)
  assert.equal(shouldRepin({ ...base, top: 1000 - NEAR_BOTTOM_PX - 1 }), false)
})

test('debounces repeated clicks after a re-pin', () => {
  assert.equal(shouldRepin({ ...base, now: REPIN_GAP_MS - 1 }), false)
  assert.equal(shouldRepin({ ...base, now: REPIN_GAP_MS }), true)
})
