// Splits a Bot reply into bubbles at blank lines: one blank line starts the next
// bubble. Blank lines inside a fenced code block, a table or a list stay where they
// are, because cutting there would break the Markdown structure.
import { useSyncExternalStore } from 'react'
import { STORAGE } from './storage.js'
import { createTextCache } from '../shared/lru.js'

const listeners = new Set()
let watchingStorage = false

function watchStorage() {
  if (watchingStorage || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return
  watchingStorage = true
  window.addEventListener('storage', (event) => {
    if (event.key === null || event.key === STORAGE.splitMessages) notify()
  })
}

function notify() {
  for (const listener of listeners) listener()
}

export function splitMessagesEnabled(storage = globalThis.localStorage) {
  try { return storage?.getItem(STORAGE.splitMessages) !== 'off' } catch { return true }
}

export function setSplitMessages(enabled, storage = globalThis.localStorage) {
  try { storage?.setItem(STORAGE.splitMessages, enabled ? 'on' : 'off') } catch { /* storage unavailable */ }
  notify()
}

function subscribe(listener) {
  listeners.add(listener)
  watchStorage()
  return () => { listeners.delete(listener) }
}

export function useSplitMessages() {
  return useSyncExternalStore(subscribe, () => splitMessagesEnabled(), () => true)
}

const FENCE_OPEN = /^\s{0,3}(`{3,}|~{3,})/
const LIST_ITEM = /^\s{0,3}(?:[-*+]|\d{1,9}[.)])\s+\S/
// Also matches a list marker that is still being typed ("-", "- ", "1", "1.").
const LIST_START = /^\s{0,3}(?:[-*+]|\d{1,9}[.)]?)(?:\s|$)/
const INDENTED = /^(?: {2,}|\t)\S/
const INDENTED_CODE = /^(?: {4,}|\t)/

const isBlank = line => line.trim() === ''

// GFM table rows: a pipe-separated line, with or without the outer pipes.
function isTableRow(line) {
  const text = line.trim()
  if (!text.includes('|')) return false
  if (text.startsWith('|') || text.endsWith('|')) return true
  const cells = text.split('|')
  return cells.length >= 3 && cells.every(cell => cell.trim() !== '')
}

function closingFence(line, fence) {
  const match = line.match(/^\s{0,3}(`{3,}|~{3,})\s*$/)
  return Boolean(match) && match[1][0] === fence.char && match[1].length >= fence.len
}

function pushSegment(out, lines) {
  let start = 0
  let end = lines.length
  while (start < end && isBlank(lines[start])) start += 1
  while (end > start && isBlank(lines[end - 1])) end -= 1
  if (end > start) out.push(lines.slice(start, end).join('\n'))
}

/**
 * Turns a reply's text blocks into bubbles. Segments made by splitting one block
 * are whole bubbles of their own: only bubbles from different blocks keep the
 * joined (flattened) corner.
 * @param {string[]} texts already stripped of tool-call tags
 * @param {boolean} enabled
 * @returns {{text: string, sourceIndex: number, first: boolean, last: boolean, joinTop: boolean, joinBottom: boolean}[]}
 */
export function splitReplyBlocks(texts, enabled) {
  const blocks = []
  for (let sourceIndex = 0; sourceIndex < texts.length; sourceIndex += 1) {
    const text = texts[sourceIndex]
    if (typeof text !== 'string' || text.trim() === '') continue
    blocks.push({ sourceIndex, parts: enabled ? splitCached(text) : [text] })
  }
  const entries = []
  for (let b = 0; b < blocks.length; b += 1) {
    const { sourceIndex, parts } = blocks[b]
    for (let p = 0; p < parts.length; p += 1) {
      entries.push({
        text: parts[p],
        sourceIndex,
        first: b === 0 && p === 0,
        last: b === blocks.length - 1 && p === parts.length - 1,
        joinTop: p === 0 && b > 0,
        joinBottom: p === parts.length - 1 && b < blocks.length - 1,
      })
    }
  }
  return entries
}

/**
 * Splits one reply's text into the segments that become bubbles.
 * @param {string} text
 * @returns {string[]}
 */
function splitMessageTextRaw(text) {
  if (typeof text !== 'string' || text === '') return []
  const lines = text.split(/\r?\n/)
  const segments = []
  let current = []
  let fence = null
  let inList = false
  let prevNonBlank = ''
  let prevTable = false
  let prevIndented = false

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    if (fence !== null) {
      current.push(line)
      if (closingFence(line, fence)) fence = null
      continue
    }
    if (!isBlank(line)) {
      const opening = line.match(FENCE_OPEN)
      if (opening) {
        fence = { char: opening[1][0], len: opening[1].length }
        current.push(line)
        inList = false
        prevNonBlank = line
        prevTable = false
        prevIndented = false
        continue
      }
    }
    if (isBlank(line)) {
      // Next non-blank line decides whether the blank line sits inside a structure.
      let next = ''
      for (let j = i + 1; j < lines.length; j += 1) {
        if (!isBlank(lines[j])) { next = lines[j]; break }
      }
      if (next !== '') {
        if (inList && (LIST_START.test(next) || INDENTED.test(next))) { current.push(line); continue }
        if (prevTable && isTableRow(next)) { current.push(line); continue }
        if (prevIndented && INDENTED_CODE.test(prevNonBlank) && INDENTED_CODE.test(next)) { current.push(line); continue }
      } else if (inList || prevTable || prevIndented) {
        // A trailing blank line may still turn out to sit inside a list, table or
        // indented block the reply is in the middle of writing. Wait for the next
        // line instead of splitting and merging back on the next token.
        current.push(line)
        continue
      }
      pushSegment(segments, current)
      current = []
      inList = false
      prevNonBlank = ''
      prevTable = false
      prevIndented = false
      continue
    }
    if (LIST_ITEM.test(line)) inList = true
    else if (!(inList && INDENTED.test(line))) inList = false
    prevNonBlank = line
    prevTable = isTableRow(line)
    prevIndented = INDENTED_CODE.test(line)
    current.push(line)
  }
  pushSegment(segments, current)
  return segments
}

// Splitting scans every line of every message again on each mount; cache the pure
// result across mounts (bounded, read-only values).
const splitCache = createTextCache(1_500_000, 600)
function splitCached(text) {
  if (typeof text !== 'string' || text === '') return []
  return splitCache(text, () => splitMessageTextRaw(text))
}
export function splitMessageText(text) {
  return splitCached(text).slice()
}
