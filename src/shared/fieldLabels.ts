// Plain words for form boxes, found from the page text around each box.
// Used by the fill boxes (screen-reader names) and by the AI (what each box asks).

/** A piece of page text at its start point, in PDF units (y goes up). */
export interface TextBit { str: string; x: number; y: number }

/** pdf.js text content items → TextBits (marked-content items have no text and are skipped). */
export function textBits(items: object[]): TextBit[] {
  return items
    .filter((i): i is { str: string; transform: number[] } => 'str' in i)
    .map(i => ({ str: i.str, x: i.transform[4], y: i.transform[5] }))
}

const SAME_LINE = 8
const LEFT_REACH = 250
const ABOVE_REACH = 30
const RIGHT_REACH = 40

/** Real words have a letter; line numbers, dots and dashes ("2", ".", "–") don't. */
const wordy = (t: TextBit) => /\p{L}/u.test(t.str)

const bounds = (r: number[]) => [Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])]

/** Checkbox words usually come just after the box: "[ ] Yes  [ ] No". */
export function rightLabel(rect: number[], texts: TextBit[]): string | undefined {
  const [, y1, x2, y2] = bounds(rect)
  const mid = (y1 + y2) / 2
  return texts
    .filter(t => wordy(t) && Math.abs(t.y - mid) <= SAME_LINE + (y2 - y1) / 2 && t.x >= x2 - 2 && t.x - x2 <= RIGHT_REACH)
    .sort((a, b) => a.x - b.x)[0]?.str.trim()
}

/** The words just left of the box on its line, or else just above it. */
export function nearbyLabel(rect: number[], texts: TextBit[]): string | undefined {
  const [x1, y1, x2, y2] = bounds(rect)
  const mid = (y1 + y2) / 2
  const words = texts.filter(wordy)
  const left = words
    .filter(t => Math.abs(t.y - mid) <= SAME_LINE + (y2 - y1) / 2 && t.x < x1 && x1 - t.x <= LEFT_REACH)
    .sort((a, b) => b.x - a.x)[0]
  if (left) return left.str.trim()
  const above = words
    .filter(t => t.y >= y2 && t.y - y2 <= ABOVE_REACH && t.x >= x1 - 20 && t.x <= x2)
    .sort((a, b) => a.y - b.y)[0]
  return above?.str.trim()
}

/**
 * What a box asks for: its tooltip, else the words beside it
 * (right of a lone checkbox, left of or above anything else).
 */
export function boxLabel(
  w: { alternativeText?: string; rect?: number[] },
  loneCheckbox: boolean,
  texts: TextBit[],
): string | undefined {
  const tip = w.alternativeText?.trim()
  if (tip) return tip
  if (!w.rect) return undefined
  return (loneCheckbox ? rightLabel(w.rect, texts) : undefined) ?? nearbyLabel(w.rect, texts)
}

/** One name per button in a group: the words right of it, else its own value. Never two the same. */
export function choiceLabels(buttons: { value: string; rect?: number[]; texts: TextBit[] }[]): string[] {
  const seen = new Set<string>()
  return buttons.map(b => {
    const words = b.rect ? rightLabel(b.rect, b.texts) : undefined
    const label = !words ? b.value : seen.has(words) ? `${words} (${b.value})` : words
    seen.add(label)
    return label
  })
}
