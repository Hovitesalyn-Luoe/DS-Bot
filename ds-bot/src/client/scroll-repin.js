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
// Within this of the floor the reader is at the very bottom: DSH treats the same
// distance (`< 1`) as "reached the floor" and follows again, so this needs no
// downward-motion proof.
export const AT_FLOOR_PX = 1

// `following` is the mirrored `data-bt-following-tail` value ('true' | 'false' | null);
// null with DSH's back-to-bottom button present means the mirror has not caught up yet
// and DSH is unpinned all the same.
// `gap` is `floor - top`; `movedDown` says this scroll moved toward the bottom.
// `atRest` is the measurement pass after content arrived: a reader sitting in the
// near-bottom band then is at the bottom too (DSH's own nearBottom threshold is the
// same band), even though no scroll event moves them; a reader who scrolls up into the
// band is handled by the scroll path, which still requires downward motion.
// `wasFollowing`: the reader had not scrolled away from the bottom (still following, or
// never left the bottom since the session opened). Then content growing while DSH
// reports it stopped following is DSH losing the tail mid-growth, whatever the gap: the
// reader never asked to leave, so the tail is brought back.
export function shouldRepin({ gap, movedDown, following, now, lastRepin, atRest = false, wasFollowing = false }) {
  if (following !== 'false') return false
  if (!Number.isFinite(gap) || gap < -0.5) return false
  if (gap > NEAR_BOTTOM_PX && !(atRest && wasFollowing)) return false
  if (!atRest && !movedDown && gap > AT_FLOOR_PX) return false
  return now - lastRepin >= REPIN_GAP_MS
}

// Whether a session is left with the reader at the bottom: following, or sitting in the
// near-bottom band. Used to remember "open this session at the bottom again" across a
// switch, which also clears any older reading anchor DSH kept while unpinned.
export function leftAtBottom({ gap, following }) {
  if (following === 'true') return true
  return Number.isFinite(gap) && gap <= NEAR_BOTTOM_PX
}
