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

function dress(card) {
  if (card.hasAttribute('data-bt-avatar')) return
  const mark = precedingMark(card)
  if (!mark) return
  const holder = document.createElement('span')
  holder.className = 'bt-changes-avatar'
  holder.setAttribute('aria-hidden', 'true')
  holder.appendChild(mark.cloneNode(true))
  card.appendChild(holder)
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
