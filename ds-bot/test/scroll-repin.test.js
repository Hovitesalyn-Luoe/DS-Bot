import test from 'node:test'
import assert from 'node:assert/strict'
import { AT_FLOOR_PX, NEAR_BOTTOM_PX, REPIN_GAP_MS, leftAtBottom, shouldRepin } from '../src/client/scroll-repin.js'

const base = { gap: 20, movedDown: true, following: 'false', now: 10_000, lastRepin: 0 }

test('re-pins when the reader scrolls down into the near-bottom band while unpinned', () => {
  assert.equal(shouldRepin(base), true)
  assert.equal(shouldRepin({ ...base, gap: NEAR_BOTTOM_PX }), true)
})

test('does not pull a reader who is scrolling up', () => {
  assert.equal(shouldRepin({ ...base, gap: 20, movedDown: false }), false)
  assert.equal(shouldRepin({ ...base, gap: 5, movedDown: false }), false)
})

test('re-pins at the exact floor even without a downward-motion proof', () => {
  assert.equal(shouldRepin({ ...base, gap: 0, movedDown: false }), true)
  assert.equal(shouldRepin({ ...base, gap: AT_FLOOR_PX, movedDown: false }), true)
  assert.equal(shouldRepin({ ...base, gap: AT_FLOOR_PX + 0.5, movedDown: false }), false)
})

test('re-pins from the measurement pass when the reader sits in the near-bottom band', () => {
  assert.equal(shouldRepin({ ...base, gap: 20, movedDown: false, atRest: true }), true)
  assert.equal(shouldRepin({ ...base, gap: NEAR_BOTTOM_PX, movedDown: false, atRest: true }), true)
  assert.equal(shouldRepin({ ...base, gap: NEAR_BOTTOM_PX + 1, movedDown: false, atRest: true }), false)
  assert.equal(shouldRepin({ ...base, gap: 20, movedDown: false, atRest: true, following: 'true' }), false)
})

test('does nothing while DSH is still following or below the band', () => {
  assert.equal(shouldRepin({ ...base, following: 'true' }), false)
  assert.equal(shouldRepin({ ...base, following: null }), false)
  assert.equal(shouldRepin({ ...base, gap: NEAR_BOTTOM_PX + 1 }), false)
  assert.equal(shouldRepin({ ...base, gap: -1 }), false)
  assert.equal(shouldRepin({ ...base, gap: NaN }), false)
})

test('debounces repeated clicks after a re-pin', () => {
  assert.equal(shouldRepin({ ...base, now: REPIN_GAP_MS - 1 }), false)
  assert.equal(shouldRepin({ ...base, now: REPIN_GAP_MS }), true)
})

test('a session is remembered as left at the bottom when following or within the band', () => {
  assert.equal(leftAtBottom({ gap: 0, following: 'true' }), true)
  assert.equal(leftAtBottom({ gap: 500, following: 'true' }), true)
  assert.equal(leftAtBottom({ gap: NEAR_BOTTOM_PX, following: 'false' }), true)
  assert.equal(leftAtBottom({ gap: NEAR_BOTTOM_PX + 1, following: 'false' }), false)
  assert.equal(leftAtBottom({ gap: NaN, following: 'false' }), false)
})

test('re-pins across a large gap when the reader never left the bottom', () => {
  // DSH dropped following mid-growth: the reader never scrolled, so the tail comes back.
  assert.equal(shouldRepin({ ...base, gap: 400, movedDown: false, atRest: true, wasFollowing: true }), true)
  // Scrolled up and reading: the band is the only place auto re-pinning is allowed.
  assert.equal(shouldRepin({ ...base, gap: 400, movedDown: false, atRest: true, wasFollowing: false }), false)
  // Scroll events still need downward motion regardless of history.
  assert.equal(shouldRepin({ ...base, gap: 400, movedDown: false, atRest: false, wasFollowing: true }), false)
  assert.equal(shouldRepin({ ...base, gap: 20, movedDown: true, atRest: false, wasFollowing: false }), true)
})
