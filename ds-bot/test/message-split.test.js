import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { splitMessageText, splitReplyBlocks, splitMessagesEnabled, setSplitMessages } from '../src/client/message-split.js'
import { BUBBLE_GAP, UTIME_GAP, bubbleGap, utimeGap, setUtimeGap, setBubbleGap } from '../src/client/bubble-gap.js'

test('splits a reply at blank lines, keeping order', () => {
  assert.deepEqual(splitMessageText('第一段\n\n第二段\n\n\n第三段'), ['第一段', '第二段', '第三段'])
})

test('a blank line with spaces or CRLF still splits', () => {
  assert.deepEqual(splitMessageText('a\r\n  \r\nb'), ['a', 'b'])
})

test('no blank line means one bubble', () => {
  assert.deepEqual(splitMessageText('line 1\nline 2'), ['line 1\nline 2'])
})

test('blank lines inside a fenced code block do not split', () => {
  const text = 'before\n\n```js\nconst a = 1\n\nconst b = 2\n```\n\nafter'
  assert.deepEqual(splitMessageText(text), ['before', '```js\nconst a = 1\n\nconst b = 2\n```', 'after'])
})

test('a tilde fence also holds its blank lines', () => {
  assert.deepEqual(splitMessageText('x\n\n~~~\na\n\nb\n~~~'), ['x', '~~~\na\n\nb\n~~~'])
})

test('an unclosed fence (while streaming) holds the rest together', () => {
  assert.deepEqual(splitMessageText('intro\n\n```\na\n\nb'), ['intro', '```\na\n\nb'])
})

test('a table separated by a blank line stays in one bubble', () => {
  const text = '| a | b |\n| --- | --- |\n| 1 | 2 |\n\n| c | d |\n| --- | --- |\n| 3 | 4 |'
  assert.deepEqual(splitMessageText(text), [text])
})

test('a loose list stays whole', () => {
  assert.deepEqual(splitMessageText('- one\n\n- two\n\n- three'), ['- one\n\n- two\n\n- three'])
})

test('an ordered list with an indented continuation stays whole', () => {
  const text = '1. first\n\n   more about first\n\n2. second'
  assert.deepEqual(splitMessageText(text), [text])
})

test('a list followed by an ordinary paragraph still splits', () => {
  assert.deepEqual(splitMessageText('- item\n\n普通段落'), ['- item', '普通段落'])
})

test('leading and trailing blank lines are trimmed from segments', () => {
  assert.deepEqual(splitMessageText('\n\na\n\n\nb\n\n'), ['a', 'b'])
})

test('streaming: a paragraph becomes a bubble at its blank line and never merges back', () => {
  const text = '甲段\n\n乙段\n\n- 一\n\n- 二\n\n尾段\n\n```js\nconst a = 1\n\nconst b = 2\n```\n\n结束'
  const expected = ['甲段', '乙段', '- 一\n\n- 二', '尾段', '```js\nconst a = 1\n\nconst b = 2\n```', '结束']
  assert.deepEqual(splitMessageText(text), expected)
  let prev = []
  for (let i = 1; i <= text.length; i += 1) {
    const now = splitMessageText(text.slice(0, i))
    assert.ok(now.length >= prev.length, `bubble count dropped at prefix ${i}: ${JSON.stringify(text.slice(0, i))}`)
    // Every bubble except the one still being written must be final already.
    for (let j = 0; j < now.length - 1; j += 1) assert.equal(now[j], prev[j], `bubble ${j} changed at prefix ${i}`)
    prev = now
  }
})

test('streaming: a completed reply ends with the same bubbles', () => {
  const text = '表前\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\n| c | d |\n| --- | --- |\n| 3 | 4 |\n\n结尾'
  assert.deepEqual(splitMessageText(text), [
    '表前',
    '| a | b |\n| --- | --- |\n| 1 | 2 |\n\n| c | d |\n| --- | --- |\n| 3 | 4 |',
    '结尾',
  ])
  let prev = []
  for (let i = 1; i <= text.length; i += 1) {
    const now = splitMessageText(text.slice(0, i))
    assert.ok(now.length >= prev.length)
    for (let j = 0; j < now.length - 1; j += 1) assert.equal(now[j], prev[j])
    prev = now
  }
})

test('corner flags: segments split from one block are whole bubbles, not joined', () => {
  const entries = splitReplyBlocks(['第一段。\n\n第二段。\n\n第三段。'], true)
  assert.deepEqual(entries.map(e => [e.first, e.last, e.joinTop, e.joinBottom]), [
    [true, false, false, false],
    [false, false, false, false],
    [false, true, false, false],
  ])
})

test('corner flags: an unsplit single block is unchanged', () => {
  assert.deepEqual(splitReplyBlocks(['one'], true).map(e => [e.first, e.last, e.joinTop, e.joinBottom]), [[true, true, false, false]])
  assert.deepEqual(splitReplyBlocks(['a', 'b'], false).map(e => [e.first, e.last, e.joinTop, e.joinBottom]), [
    [true, false, false, true],
    [false, true, true, false],
  ])
})

test('corner flags: joins stay between different blocks, not inside a split block', () => {
  const entries = splitReplyBlocks(['a', 'b\n\nc'], true)
  assert.deepEqual(entries.map(e => e.text), ['a', 'b', 'c'])
  assert.deepEqual(entries.map(e => [e.first, e.last, e.joinTop, e.joinBottom]), [
    [true, false, false, true],
    [false, false, true, false],
    [false, true, false, false],
  ])
})

test('bubble gap defaults to 4px, persists, and clamps to 0–24', () => {
  const data = new Map()
  const storage = {
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)) },
  }
  assert.equal(BUBBLE_GAP.fallback, 4)
  assert.equal(bubbleGap(storage), 4)
  setBubbleGap(10, storage)
  assert.equal(bubbleGap(storage), 10)
  setBubbleGap(100, storage)
  assert.equal(bubbleGap(storage), 24)
  setBubbleGap(-5, storage)
  assert.equal(bubbleGap(storage), 0)
  data.set('ds-bot:bubble-gap', 'oops')
  assert.equal(bubbleGap(storage), 4)
})

test('time gap under the last bubble defaults to 8px, persists, and clamps to 0–24', () => {
  const data = new Map()
  const storage = {
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)) },
  }
  assert.equal(UTIME_GAP.fallback, 8)
  assert.equal(utimeGap(storage), 8)
  setUtimeGap(12, storage)
  assert.equal(utimeGap(storage), 12)
  setUtimeGap(99, storage)
  assert.equal(utimeGap(storage), 24)
  setUtimeGap(-1, storage)
  assert.equal(utimeGap(storage), 0)
  assert.equal(bubbleGap(storage), 4, 'the two gap settings stay independent')
})

test('the time gap setting reaches the assistant and both user time rows', () => {
  const css = readFileSync(new URL('../src/client/styles.js', import.meta.url), 'utf8')
  // Every rule subtracts its container's own flex gap, so the slider value is the
  // total bubble-to-time gap: .bt-astack 4px, .bt-ustack 8px, .bt-urow 6px.
  for (const [selector, gap] of [
    ['.bt-astack>.bt-utime', '4px'],
    ['.bt-ustack>.bt-utime', '8px'],
    ['.bt-urow>.bt-utime', '6px'],
  ]) {
    assert.ok(css.includes(`body:not([data-bt-layout=flat]) ${selector}{margin-top:calc(var(--bt-utime-gap,8px) - ${gap})}`), selector)
  }
  assert.ok(css.includes('.bt-astack{display:flex;flex-direction:column;align-items:flex-start;gap:4px'))
  assert.ok(css.includes('.bt-urow{display:flex;flex-direction:column;align-items:flex-end;gap:6px'))
  const user = readFileSync(new URL('../src/client/user-message.js', import.meta.url), 'utf8')
  assert.ok(user.includes('.bt-ustack{min-width:0;max-width:calc(var(--bt-msg-w) * 100%);display:flex;flex-direction:column;align-items:flex-end;gap:8px}'))
})

test('the split switch defaults on and can be turned off', () => {
  const data = new Map()
  const storage = {
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)) },
  }
  assert.equal(splitMessagesEnabled(storage), true)
  setSplitMessages(false, storage)
  assert.equal(splitMessagesEnabled(storage), false)
  setSplitMessages(true, storage)
  assert.equal(splitMessagesEnabled(storage), true)
})
