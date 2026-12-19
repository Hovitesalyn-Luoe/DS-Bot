// The host draws its changed-files card at the tail of a turn without a sender face.
// Give the card the next thing to the message above it: the Bot's own mark, copied in so
// the card carries the same avatar image (or character) as the message it belongs to.

function precedingMark(card) {
  let found = null
  for (const mark of document.querySelectorAll('.bt-mark')) {
    if (card.compareDocumentPosition(mark) & Node.DOCUMENT_POSITION_PRECEDING) found = mark
  }
  return found
}

function precedingBubble(card) {
  let found = null
  for (const bubble of document.querySelectorAll('.bt-bubble, .bt-ububble')) {
    if (card.compareDocumentPosition(bubble) & Node.DOCUMENT_POSITION_PRECEDING) found = bubble
  }
  return found
}

function precedingTime(card) {
  let found = null
  for (const time of document.querySelectorAll('.bt-utime')) {
    if (card.compareDocumentPosition(time) & Node.DOCUMENT_POSITION_PRECEDING) found = time
  }
  return found
}

function dress(card) {
  if (card.hasAttribute('data-bt-avatar')) return
  const mark = precedingMark(card)
  if (!mark) return
  const markRect = mark.getBoundingClientRect()
  const bubble = precedingBubble(card)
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
  const time = precedingTime(card)
  const label = time?.textContent?.trim()
  if (label) {
    const stamp = document.createElement('div')
    stamp.className = 'bt-changes-time'
    stamp.textContent = label
    card.appendChild(stamp)
  }
  card.setAttribute('data-bt-avatar', '')
}

export function installChangedFilesAvatar() {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return () => {}
  let scheduled = false
  const scan = () => {
    for (const card of document.querySelectorAll('[data-changed-files]:not([data-bt-avatar])')) dress(card)
  }
  const schedule = () => {
    if (scheduled) return
    scheduled = true
    requestAnimationFrame(() => {
      scheduled = false
      scan()
    })
  }
  const observer = new MutationObserver(schedule)
  observer.observe(document.body, { childList: true, subtree: true })
  scan()
  return () => observer.disconnect()
}
