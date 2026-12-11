// Label touches that need the boxes around a box: the first part of a split box,
// and the table row of checkboxes that share a line with a box in that row.

/** A box's words and where it sits: `rect` is [left, low, right, high] in one page's units, x growing rightwards. */
export interface Neighbour {
  field: { type: string; label?: string; row?: string }
  page: number
  rect: number[]
}

const height = (n: Neighbour) => n.rect[3] - n.rect[1]

/** The two boxes share most of their height on one page. */
function sameLine(a: Neighbour, b: Neighbour): boolean {
  const shared = Math.min(a.rect[3], b.rect[3]) - Math.max(a.rect[1], b.rect[1])
  return a.page === b.page && shared >= 0.5 * Math.min(height(a), height(b))
}

/** "Phone" before "Phone (part 2)" becomes "Phone (part 1)": the nearest box left of the second part with the same words. */
function firstParts(boxes: Neighbour[]): void {
  for (const n of boxes) {
    const base = /^(.*) \(part 2\)$/.exec(n.field.label ?? '')?.[1]
    if (!base) continue
    const head = boxes
      .filter(o => o.field.label === base && sameLine(o, n) && o.rect[2] <= n.rect[0] + 0.5 * height(n))
      .sort((a, b) => b.rect[2] - a.rect[2])[0]
    if (head) head.field.label = `${base} (part 1)`
  }
}

/** A checkbox with no row takes the row of the box it shares a line with. */
function checkboxRows(boxes: Neighbour[]): void {
  for (const n of boxes) {
    if (n.field.type !== 'checkbox' || n.field.row) continue
    const row = boxes.find(o => o.field.type === 'text' && o.field.row && sameLine(o, n))?.field.row
    if (row) n.field.row = row
  }
}

/** Fill in the labels and rows that depend on the neighbouring boxes. Changes the fields in place. */
export function linkNeighbours(boxes: Neighbour[]): void {
  firstParts(boxes)
  checkboxRows(boxes)
}
