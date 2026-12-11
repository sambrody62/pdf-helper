// How wide text is, from the standard Helvetica and Times-Roman font tables
// (thousandths of the font size, characters 32–126). pdf.js gives only the
// width of a whole piece of text; these split it into parts. Arial has the
// same widths as Helvetica, so most office PDFs match one of the two.

const HELVETICA = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556,
  556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
]

const TIMES = [
  250, 333, 408, 500, 500, 833, 778, 180, 333, 333, 500, 564, 250, 333, 250, 278, 500, 500, 500, 500, 500, 500, 500, 500,
  500, 500, 278, 278, 564, 564, 564, 444, 921, 722, 667, 667, 722, 611, 556, 722, 722, 333, 389, 722, 611, 889, 722, 722,
  556, 722, 667, 556, 611, 722, 722, 944, 722, 722, 611, 333, 278, 333, 469, 500, 333, 444, 500, 444, 500, 444, 333, 500,
  500, 278, 278, 500, 278, 778, 500, 500, 500, 500, 333, 389, 278, 500, 500, 722, 500, 500, 444, 480, 200, 480, 541,
]

/** A letter outside the tables counts as a typical lower-case letter. */
const OTHER = 520
const FIXED = 600

/** Width of `text` in ems, for pdf.js's font family ('serif', 'sans-serif' or 'monospace'). */
export function emWidth(text: string, family: string): number {
  if (family === 'monospace') return (Array.from(text).length * FIXED) / 1000
  const table = family === 'serif' ? TIMES : HELVETICA
  let sum = 0
  for (const c of text) {
    const code = c.codePointAt(0)!
    sum += code >= 32 && code <= 126 ? table[code - 32] : OTHER
  }
  return sum / 1000
}
