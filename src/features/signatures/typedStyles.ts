// The three handwriting fonts a typed name can be written in. Each is bundled in ./fonts as one file per
// set of letters (see fontRanges), under the SIL Open Font License (license file beside it), so it works offline.
import { FONT_FILES } from './fontRanges'

export const STYLES = [
  { id: 'great-vibes', family: 'Great Vibes', label: 'Fancy' },
  { id: 'dancing-script', family: 'Dancing Script', label: 'Neat' },
  { id: 'caveat', family: 'Caveat', label: 'Casual' },
] as const

export type TypedStyle = (typeof STYLES)[number]
export type StyleId = TypedStyle['id']

/** "U+0000-00FF,U+0131" → [[0, 255], [305, 305]]. */
function parseRanges(css: string): [number, number][] {
  return css.split(',').map(part => {
    const [from, to = from] = part.trim().replace(/^U\+/i, '').split('-')
    return [parseInt(from, 16), parseInt(to, 16)]
  })
}

const COVERS = new Map(STYLES.map(s => [s.id, Object.values(FONT_FILES[s.id]).flatMap(parseRanges)]))

/** Trimmed, with runs of spaces squeezed to one and accents joined to their letters. */
export const cleanName = (name: string) => name.normalize('NFC').trim().replace(/\s+/g, ' ')

/** Every letter of the name is in one of the style's bundled files, so no stand-in font would be used. */
export function canWrite(style: TypedStyle, name: string): boolean {
  const ranges = COVERS.get(style.id) ?? []
  const letters = [...cleanName(name)].filter(c => c !== ' ')
  return letters.length > 0 && letters.every(c => {
    const code = c.codePointAt(0)!
    return ranges.some(([from, to]) => code >= from && code <= to)
  })
}

export interface FaceSpec { family: string; src: string; unicodeRange: string }

/** One font face per bundled file, limited to its letters. `urlFor` turns a file name into its served address. */
export function fontFaces(urlFor: (file: string) => string): FaceSpec[] {
  return STYLES.flatMap(s => Object.entries(FONT_FILES[s.id]).map(([subset, unicodeRange]) => ({
    family: s.family, src: `url("${urlFor(`${s.id}-${subset}.woff2`)}") format("woff2")`, unicodeRange,
  })))
}

const KEY = 'pdf-helper.signature-style'

/** The style she picked last time on this device, if any. */
export function lastStyle(): StyleId | null {
  try {
    const id = localStorage.getItem(KEY)
    return STYLES.find(s => s.id === id)?.id ?? null
  } catch {
    return null
  }
}

/** Remember her pick for next time. Blocked storage just means it isn't remembered. */
export function rememberStyle(id: StyleId): void {
  try {
    localStorage.setItem(KEY, id)
  } catch {
    // Storage blocked (private window): nothing to keep.
  }
}
