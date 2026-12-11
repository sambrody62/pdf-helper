/**
 * Where a dragged page ends up (the `to` for the movePage action) when it is
 * dropped on the page at `over`, above it or (`after`) below it.
 */
export function dropIndex(from: number, over: number, after: boolean): number {
  if (from === over) return from
  const slot = over + (after ? 1 : 0)
  return from < slot ? slot - 1 : slot
}

/** True when `clientY` is in the bottom half of `rect`. */
export function isLowerHalf(clientY: number, rect: { top: number; height: number }): boolean {
  return clientY > rect.top + rect.height / 2
}
