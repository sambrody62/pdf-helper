/** Smallest space between two tags in the margin, in px. */
export const TAG_GAP = 40

/**
 * Tags go down the margin from top to bottom, each beside its own row (`rows`: each row's middle, in px)
 * or just under the tag above it, so tags on nearby rows never cover each other. Tops come back in `rows` order.
 */
export function marginTops(rows: number[], gap = TAG_GAP): number[] {
  const order = rows.map((row, at) => ({ row, at })).sort((a, b) => a.row - b.row || a.at - b.at)
  const tops = new Array<number>(rows.length)
  let last = -Infinity
  for (const { row, at } of order) {
    last = Math.max(row, last + gap)
    tops[at] = last
  }
  return tops
}

/** Height of a tag under a box plus a little air, in px. */
export const UNDER_GAP = 34

/** Where a tag under a box sits: its top and its left and right edges, in px. */
export interface UnderTag { top: number; left: number; right: number }

/**
 * Tags under their boxes (phones), top to bottom: a tag that would cover one already placed in the
 * same columns moves down just below it. Tops come back in `tags` order.
 */
export function underTops(tags: UnderTag[], gap = UNDER_GAP): number[] {
  const order = tags.map((t, at) => ({ ...t, at })).sort((a, b) => a.top - b.top || a.at - b.at)
  const placed: UnderTag[] = []
  const tops = new Array<number>(tags.length)
  for (const t of order) {
    let top = t.top
    const inTheWay = () => placed.find(p => p.left < t.right && t.left < p.right && top < p.top + gap && p.top < top + gap)
    for (let p = inTheWay(); p; p = inTheWay()) top = p.top + gap
    placed.push({ top, left: t.left, right: t.right })
    tops[t.at] = top
  }
  return tops
}
