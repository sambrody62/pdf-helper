/** A 9-digit private number: a Social Security number or an EIN (business tax ID). */
export type TaxIdKind = 'ssn' | 'ein'

/** How each number is printed in boxes: SSN 3-2-4, EIN 2-7. */
const LAYOUT: Record<TaxIdKind, number[]> = { ssn: [3, 2, 4], ein: [2, 7] }

const digits = (s: string) => s.replace(/\D/g, '')

/** Her number cut to fit n boxes in a row (one digit a box for nine), or null when it can't fit. */
export function splitDigits(kind: TaxIdKind, saved: string, n: number): string[] | null {
  const d = digits(saved)
  if (d.length !== 9) return null
  if (n === 9) return [...d]
  const sizes = LAYOUT[kind]
  if (n !== sizes.length) return null
  let at = 0
  return sizes.map(size => d.slice(at, (at += size)))
}

/** "123456789" → "12-3456789"; empty when it is not 9 digits. */
export function einText(ein: string): string {
  const d = digits(ein)
  return d.length === 9 ? `${d.slice(0, 2)}-${d.slice(2)}` : ''
}

/** How a 9-digit number is written: an SSN as 123-45-6789, an EIN as 12-3456789; empty when it is not 9 digits. */
export function taxIdText(kind: TaxIdKind, number: string): string {
  const d = digits(number)
  if (d.length !== 9) return ''
  return kind === 'ein' ? einText(d) : `${d.slice(0, 3)}-${d.slice(3, 5)}-${d.slice(5)}`
}
