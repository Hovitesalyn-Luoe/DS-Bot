import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = name => readFileSync(new URL(`../src/client/${name}`, import.meta.url), 'utf8')

test('a newly arrived bubble gets a pop-in, history batches stay still', () => {
  const css = read('styles.js')
  assert.match(css, /@keyframes bt-msg-pop/)
  assert.match(css, /\.bt-msg\[data-bt-pop\],\.bt-umsg\[data-bt-pop\]\{animation:bt-msg-pop/)
  assert.match(css, /\[data-submission-echo\],\[data-pending-steering\]\{display:none\}/)
  assert.match(css, /prefers-reduced-motion:reduce\)\{\.bt-msg\[data-bt-pop\],\.bt-umsg\[data-bt-pop\]/)
  assert.match(css, /@keyframes bt-msg-settle/)
  const pop = read('message-pop.js')
  assert.match(pop, /data-bt-pop/)
  assert.match(pop, /MAX_SOLO = 3/)
  const cells = read('cells.js')
  assert.match(cells, /usePopIn\(row\)/)
  assert.match(cells, /data-bt-settle/)
  assert.doesNotMatch(cells, /usePopIn\(rowRef\)/)
  const user = read('user-message.js')
  assert.match(user, /usePopIn\(row\)/)
})
