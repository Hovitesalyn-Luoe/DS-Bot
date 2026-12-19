import test from 'node:test'
import assert from 'node:assert/strict'

// Each test loads the module fresh so the shared subscriber set starts empty.
let fresh = 0
async function load() {
  return import(`../src/client/window-resize.js?case=${++fresh}`)
}

function fakeWindow() {
  const added = []
  const removed = []
  return {
    added,
    removed,
    window: {
      addEventListener(name, fn) { added.push([name, fn]) },
      removeEventListener(name, fn) { removed.push([name, fn]) },
    },
  }
}

test('subscribers share one resize listener until the last one leaves', async () => {
  const fake = fakeWindow()
  const previous = globalThis.window
  globalThis.window = fake.window
  try {
    const { onWindowResize } = await load()
    const calls = []
    const stopA = onWindowResize(() => calls.push('a'))
    const stopB = onWindowResize(() => calls.push('b'))
    assert.equal(fake.added.length, 1)
    assert.equal(fake.added[0][0], 'resize')
    fake.added[0][1]()
    assert.deepEqual(calls, ['a', 'b'])
    stopA()
    assert.equal(fake.removed.length, 0)
    stopA()
    assert.equal(fake.removed.length, 0)
    stopB()
    assert.equal(fake.removed.length, 1)
    assert.equal(fake.removed[0][0], 'resize')
    assert.equal(fake.removed[0][1], fake.added[0][1])
    onWindowResize(() => {})()
  } finally {
    globalThis.window = previous
  }
})

test('a throwing subscriber does not stop the others', async () => {
  const fake = fakeWindow()
  const previous = globalThis.window
  const thrown = []
  const originalSetTimeout = globalThis.setTimeout
  globalThis.setTimeout = (fn) => { try { fn() } catch (error) { thrown.push(error) } }
  globalThis.window = fake.window
  try {
    const { onWindowResize } = await load()
    const calls = []
    const stopA = onWindowResize(() => { calls.push('a'); throw new Error('boom') })
    const stopB = onWindowResize(() => calls.push('b'))
    fake.added[0][1]()
    assert.deepEqual(calls, ['a', 'b'])
    assert.equal(thrown.length, 1)
    stopA()
    stopB()
  } finally {
    globalThis.window = previous
    globalThis.setTimeout = originalSetTimeout
  }
})
