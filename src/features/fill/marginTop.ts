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
