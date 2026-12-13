/**
 * Where a dragged page ends up (the `to` for the movePage action) when it is
 * dropped on the page at `over`, before it or (`after`) after it.
 */
export function dropIndex(from: number, over: number, after: boolean): number {
  if (from === over) return from
  const slot = over + (after ? 1 : 0)
  return from < slot ? slot - 1 : slot
}

/** True when `clientX` is in the right half of `rect`: the tiles sit in rows. */
export function isRightHalf(clientX: number, rect: { left: number; width: number }): boolean {
  return clientX > rect.left + rect.width / 2
}
