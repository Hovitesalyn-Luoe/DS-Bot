// The turn's edited-files card as one more bubble of the Bot's message. The turn data
// announces a `workspace/changes` event (`{ seq }`); the summary comes from the same
// authenticated route DSH's own card reads, fetched once per (session, seq).
import { createElement as h, Fragment, useEffect, useState } from 'react'
import { FileTypeIcon } from './dsh-primitives.js'
import { ChevronDownIcon, ChevronUpIcon } from './icons.js'
import { t } from './i18n.js'

const COLLAPSED_ROWS = 4
const summaries = new Map()
const listeners = new Map()
const summaryKey = (sessionId, seq) => `${sessionId}\u0000${seq}`

function validSummary(value) {
  return value !== null && typeof value === 'object'
    && Array.isArray(value.files)
    && Number.isInteger(value.turn)
    && Number.isInteger(value.total)
    && value.files.every(file => file !== null && typeof file === 'object'
      && typeof file.path === 'string' && typeof file.display === 'string'
      && Number.isInteger(file.added) && Number.isInteger(file.deleted))
}

function loadSummary(sessionId, seq) {
  const key = summaryKey(sessionId, seq)
  if (summaries.has(key)) return
  summaries.set(key, { status: 'loading' })
  const url = `api/changes.summary?${new URLSearchParams({ sessionId, seq: String(seq) })}`
  let request
  try {
    request = typeof fetch === 'function'
      ? fetch(url, { credentials: 'same-origin' })
      : Promise.reject(new Error('fetch unavailable'))
  } catch (error) {
    request = Promise.reject(error)
  }
  Promise.resolve(request).then(async (response) => {
    if (!response?.ok) return { status: 'missing' }
    const value = await response.json().catch(() => null)
    return validSummary(value) ? { status: 'ok', summary: value } : { status: 'missing' }
  }, () => ({ status: 'missing' })).then((next) => {
    summaries.set(key, next)
    for (const listener of listeners.get(key) ?? []) listener()
  })
}

export function useChangesSummary(sessionId, seq) {
  const key = sessionId && Number.isSafeInteger(seq) ? summaryKey(sessionId, seq) : null
  const [, setTick] = useState(0)
  useEffect(() => {
    if (key === null) return undefined
    let live = true
    const listener = () => { if (live) setTick(tick => tick + 1) }
    let set = listeners.get(key)
    if (set === undefined) { set = new Set(); listeners.set(key, set) }
    set.add(listener)
    loadSummary(sessionId, seq)
    return () => {
      live = false
      set.delete(listener)
      if (set.size === 0) listeners.delete(key)
    }
  }, [key, sessionId, seq])
  return key === null ? undefined : summaries.get(key)
}

function Counts({ added, deleted }) {
  return h(Fragment, null,
    h('span', { className: 'bt-edited-added' }, `+${added}`),
    h('span', { className: 'bt-edited-deleted' }, `−${deleted}`))
}

function fileName(path) {
  const parts = String(path).split(/[\\/]/)
  return parts[parts.length - 1] || path
}

function Stat({ file, added, deleted, total }) {
  if (total === 1 && file?.binary === true) return h('span', { className: 'bt-edited-stat' }, t('binary'))
  if (total === 1 && file?.oversized === true) return h('span', { className: 'bt-edited-stat' }, t('too large'))
  return h('span', { className: 'bt-edited-stat' }, h(Counts, { added, deleted }))
}

function FileRow({ file, index, onOpen }) {
  const counts = file.binary === true ? t('binary')
    : file.oversized === true ? t('too large')
      : h(Counts, { added: file.added, deleted: file.deleted })
  return h('li', { key: `${file.path}:${index}` },
    h('button', {
      type: 'button',
      className: 'bt-edited-row',
      'aria-label': t('View changes to {name}', { name: file.display }),
      onClick: () => onOpen(index),
    },
    h('span', { className: 'bt-edited-path' }, file.display),
    h('span', { className: 'bt-edited-counts' }, counts)))
}

export function ChangedFilesBubble({ sessionId, seq, turn, actions }) {
  const state = useChangesSummary(sessionId, seq)
  const [expanded, setExpanded] = useState(false)
  if (state?.status !== 'ok') return null
  const summary = state.summary
  const files = summary.files
  if (files.length === 0) return null
  const single = summary.total === 1 ? files[0] : undefined
  const foldable = files.length > COLLAPSED_ROWS
  const rows = foldable && !expanded ? files.slice(0, COLLAPSED_ROWS) : files
  const open = (index) => {
    actions?.openChanges?.({ sessionId, seq, turn: summary.turn ?? turn, initialFileIndex: index })
  }
  const title = single === undefined
    ? t('Edited {count} files', { count: String(summary.total) })
    : t('Edited {name}', { name: fileName(single.path) })
  const head = h('button', {
    type: 'button',
    className: 'bt-edited-head',
    'aria-label': single === undefined
      ? t("Review this turn's changes in the sidebar")
      : t('View changes to {name}', { name: single.display }),
    onClick: () => open(0),
  },
  h('span', { className: 'bt-edited-icon', 'aria-hidden': true },
    h(FileTypeIcon, single === undefined ? { kind: 'code', size: 18 } : { path: single.path, size: 18 })),
  h('span', { className: 'bt-edited-titles' },
    h('span', { className: 'bt-edited-title' }, title),
    h(Stat, { file: single, added: summary.added, deleted: summary.deleted, total: summary.total })))
  const list = single === undefined
    ? h('ul', { className: 'bt-edited-list' }, rows.map((file, index) => h(FileRow, { key: `${file.path}:${index}`, file, index, onOpen: open })))
    : null
  const toggle = foldable
    ? h('button', {
      type: 'button',
      className: 'bt-edited-toggle',
      'aria-expanded': expanded,
      'aria-label': expanded ? t('Collapse changed files') : t('Show all {count} changed files', { count: String(files.length) }),
      onClick: () => setExpanded(value => !value),
    },
    h('span', null, expanded ? t('Collapse') : t('All {count} files', { count: String(files.length) })),
    expanded ? h(ChevronUpIcon) : h(ChevronDownIcon))
    : null
  return h('div', { className: 'bt-msg bt-edited-msg', 'data-first': '', 'data-last': '' },
    h('div', { className: 'bt-msg-line' },
      h('div', { className: 'bt-bubble bt-edited-bubble' }, head, list, toggle)))
}

export const CHANGED_FILES_CSS = `
.bt-edited-msg{width:min(560px,100%)}
.bt-edited-msg>.bt-msg-line{width:100%}
.bt-edited-bubble{box-sizing:border-box;width:100%;padding:0;overflow:hidden}
body[data-bt-layout=flat] .bt-edited-bubble{background:var(--bt-bubble);padding:0;border-radius:12px}
.bt-edited-head{box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;padding:8px 12px;border:0;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.bt-edited-head:hover{background:var(--bt-hover)}
.bt-edited-head:focus-visible{outline:2px solid var(--bt-accent);outline-offset:-2px}
.bt-edited-icon{flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:9px;background:var(--bt-hover);color:var(--bt-ink-2)}
.bt-edited-titles{display:flex;flex-direction:column;flex:1;min-width:0}
.bt-edited-title{font-size:13px;font-weight:500;line-height:20px;color:var(--bt-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bt-edited-stat{display:inline-flex;gap:6px;font-size:10px;line-height:16px;color:var(--bt-ink-3);font-variant-numeric:tabular-nums}
.bt-edited-added{color:var(--bt-green);font-variant-numeric:tabular-nums}
.bt-edited-deleted{color:var(--bt-danger);font-variant-numeric:tabular-nums}
.bt-edited-list{list-style:none;margin:0;padding:0;border-top:1px solid var(--bt-line)}
.bt-edited-list li{margin:0;padding:0}
.bt-edited-row{box-sizing:border-box;display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;min-height:24px;padding:7px 14px;border:0;background:transparent;color:var(--bt-ink-2);font:inherit;font-size:11px;line-height:18px;text-align:left;cursor:pointer}
.bt-edited-row:hover{background:var(--bt-hover)}
.bt-edited-row:focus-visible{outline:2px solid var(--bt-accent);outline-offset:-2px}
.bt-edited-path{min-width:0;flex:1;font-family:var(--bt-mono,ui-monospace,SFMono-Regular,Menlo,monospace);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bt-edited-counts{display:inline-flex;gap:6px;flex:none;white-space:nowrap;font-size:12px}
.bt-edited-toggle{box-sizing:border-box;display:inline-flex;align-items:center;gap:4px;width:100%;padding:8px 14px;border:0;background:transparent;color:var(--bt-ink-3);font:inherit;font-size:12px;line-height:18px;text-align:left;cursor:pointer}
.bt-edited-toggle:hover{background:var(--bt-hover)}
.bt-edited-toggle:focus-visible{outline:2px solid var(--bt-accent);outline-offset:-2px}
`
