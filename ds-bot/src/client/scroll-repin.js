// DSH's Chat normally re-pins to the tail on its own when a scroll reaches the floor,
// or after its 500 ms sample lands within 25 px of it. While a reply streams in, the
// floor keeps growing: a wheel scroll back to "the bottom" can stop a few pixels short
// before DSH samples, the sample then sees it as no longer near the bottom, and the
// chat stays unpinned even though the reader is sitting at the bottom. DS Bot watches
// the same scroll: when the reader moves toward the bottom into the near-bottom band
// while DSH reports it is not following, we press DSH's own back-to-bottom button (the
// same control the new-message pill uses), which calls DSH's returnToBottom and
// resumes following. Nothing here touches layout or scroll geometry.
export const NEAR_BOTTOM_PX = 24
export const REPIN_GAP_MS = 150

// `following` is the mirrored `data-bt-following-tail` value ('true' | 'false' | null).
// Only a downward move into the band triggers: coming to rest slightly above the bottom
// after scrolling up must not pull the reader back down.
export function shouldRepin({ top, previousTop, floor, following, now, lastRepin }) {
  if (following !== 'false') return false
  if (!Number.isFinite(top) || !Number.isFinite(floor)) return false
  if (!(top > previousTop + 0.5)) return false
  if (floor - top > NEAR_BOTTOM_PX || floor - top < -0.5) return false
  return now - lastRepin >= REPIN_GAP_MS
}
