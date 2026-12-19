// The host draws its changed-files card at the tail of a turn without a sender face.
// Give the card the next thing to the message above it: the Bot's own mark, copied in so
// the card carries the same avatar image (or character) as the message it belongs to.

const processed = new WeakSet()

function lastBefore(card, list) {
  let found = null
  for (const el of list) {
    if (card.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING) found = el
  }
  return found
}

function dress(card, marks, bubbles, times) {
  if (processed.has(card) || card.hasAttribute('data-bt-avatar')) return
  processed.add(card)
  const mark = lastBefore(card, marks)
  if (!mark) return
  const markRect = mark.getBoundingClientRect()
  const bubble = lastBefore(card, bubbles)
  const bubbleStyle = bubble === null ? null : getComputedStyle(bubble)
  const bubbleRect = bubble?.getBoundingClientRect()
  if (markRect.width > 1) card.style.setProperty('--bt-changes-avatar-size', `${Math.round(markRect.width)}px`)
  if (bubbleRect !== undefined) card.style.setProperty('--bt-changes-gap', `${Math.max(0, Math.round(bubbleRect.left - markRect.right))}px`)
  if (bubbleStyle) card.style.setProperty('--bt-changes-radius', bubbleStyle.borderTopLeftRadius)
  const markRadius = getComputedStyle(mark).borderTopLeftRadius
  if (markRadius) card.style.setProperty('--bt-changes-avatar-radius', markRadius)
  const holder = document.createElement('span')
  holder.className = 'bt-changes-avatar'
  holder.setAttribute('aria-hidden', 'true')
  holder.appendChild(mark.cloneNode(true))
  card.appendChild(holder)
  const time = lastBefore(card, times)
  const label = time?.textContent?.trim()
  if (label) {
    time.setAttribute('data-bt-time-hidden', '')
    const stamp = document.createElement('div')
    stamp.className = 'bt-changes-time'
    stamp.textContent = label
    card.appendChild(stamp)
  }
  card.setAttribute('data-bt-avatar', '')
}

export function installChangedFilesAvatar() {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return () => {}
  const pending = new Set()
  let scheduled = false

  const flush = () => {
    scheduled = false
    const cards = [...pending]
    pending.clear()
    const live = cards.filter(card => card.isConnected && !processed.has(card))
    if (live.length === 0) return
    const marks = document.querySelectorAll('.bt-mark')
    const bubbles = document.querySelectorAll('.bt-bubble, .bt-ububble')
    const times = document.querySelectorAll('.bt-utime')
    for (const card of live) dress(card, marks, bubbles, times)
  }
  const schedule = () => {
    if (scheduled) return
    scheduled = true
    requestAnimationFrame(flush)
  }
  const add = (node) => {
    if (node.nodeType !== 1) return
    if (node.matches('[data-changed-files]')) pending.add(node)
    else for (const card of node.querySelectorAll('[data-changed-files]')) pending.add(card)
  }
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) add(node)
    }
    if (pending.size > 0) schedule()
  })
  observer.observe(document.body, { childList: true, subtree: true })
  for (const card of document.querySelectorAll('[data-changed-files]')) pending.add(card)
  if (pending.size > 0) schedule()
  return () => observer.disconnect()
}
