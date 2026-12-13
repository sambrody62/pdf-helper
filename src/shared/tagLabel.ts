const PART = / \(part \d+\)$/

/** The words every part of a box in parts shares ("SSN (part 2)" → "SSN"); a box not in parts keeps its words. */
export const partBase = (label: string) => label.replace(PART, '')

/** True for one part of a box in parts. */
export const isPart = (label: string) => PART.test(label)

/** A box’s words for its Later pill and its check card: no "(part N)", no leading line number, no "(optional)". */
export function shortLabel(label: string): string {
  const words = partBase(label).replace(/^\s*\d{1,2}[a-z]?[.)]?\s+/i, '').replace(/\s*\(optional\)/gi, '').trim()
  return words || label
}
