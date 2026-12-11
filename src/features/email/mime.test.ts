import { describe, expect, it } from 'vitest'
import { buildMimeMessage } from './mime'

/** Undo base64url → the raw RFC 2822 text. */
function decodeRaw(raw: string): string {
  const b64 = raw.replace(/-/g, '+').replace(/_/g, '/')
  return atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
}

const bytesOf = (b64: string) => Uint8Array.from(atob(b64.replace(/\r\n/g, '')), c => c.charCodeAt(0))
const utf8 = (b64: string) => new TextDecoder().decode(bytesOf(b64))

/** Decode one RFC 2047 header value made of =?UTF-8?B?...?= words. */
function decodeWords(value: string): string {
  const words = value.split(/\r\n /).map(w => /^=\?UTF-8\?B\?(.*)\?=$/.exec(w.trim()))
  return words.map(m => (m ? utf8(m[1]) : '')).join('')
}

function parse(raw: string) {
  const text = decodeRaw(raw)
  const [head, ...rest] = text.split('\r\n\r\n')
  const body = rest.join('\r\n\r\n')
  const boundary = /boundary="([^"]+)"/.exec(head)![1]
  const parts = body.split(`--${boundary}`)
  return { text, head, boundary, parts }
}

const pdf = new Uint8Array(Array.from({ length: 300 }, (_, i) => i % 256))
const base = { to: ['a@example.com', 'b@example.com'], subject: 'Lease', body: 'Hi there', filename: 'lease.pdf', pdfBytes: pdf }

describe('buildMimeMessage', () => {
  it('returns base64url with no padding or + / characters', () => {
    const raw = buildMimeMessage(base)
    expect(raw).toMatch(/^[A-Za-z0-9_-]+$/)
  })

  it('uses CRLF for every line break', () => {
    const { text } = parse(buildMimeMessage(base))
    expect(text.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/)
  })

  it('writes the main headers', () => {
    const { head } = parse(buildMimeMessage(base))
    expect(head).toContain('To: a@example.com, b@example.com')
    expect(head).toContain('MIME-Version: 1.0')
    expect(head).toMatch(/Content-Type: multipart\/mixed; boundary="[^"]+"/)
    expect(decodeWords(/Subject: (.*(?:\r\n .*)*)/.exec(head)![1])).toBe('Lease')
  })

  it('encodes a UTF-8 subject and folds long ones into short words', () => {
    const subject = 'Café lease — signed ✓ '.repeat(6).trim()
    const { head } = parse(buildMimeMessage({ ...base, subject }))
    const value = /Subject: (.*(?:\r\n .*)*)/.exec(head)![1]
    expect(decodeWords(value)).toBe(subject)
    for (const line of head.split('\r\n')) expect(line.length).toBeLessThanOrEqual(78)
  })

  it('puts the note in a UTF-8 text part', () => {
    const { parts } = parse(buildMimeMessage({ ...base, body: 'Thanks — Jane ✓' }))
    const part = parts[1]
    expect(part).toContain('Content-Type: text/plain; charset="UTF-8"')
    expect(part).toContain('Content-Transfer-Encoding: base64')
    expect(utf8(part.split('\r\n\r\n')[1].trim())).toBe('Thanks — Jane ✓')
  })

  it('attaches the PDF so it decodes back to the same bytes', () => {
    const { parts } = parse(buildMimeMessage(base))
    const part = parts[2]
    expect(part).toContain('Content-Type: application/pdf; name="lease.pdf"')
    expect(part).toContain('Content-Disposition: attachment; filename="lease.pdf"')
    expect(part).toContain('Content-Transfer-Encoding: base64')
    expect(bytesOf(part.split('\r\n\r\n')[1].trim())).toEqual(pdf)
  })

  it('wraps base64 lines at 76 characters', () => {
    const { parts } = parse(buildMimeMessage(base))
    const lines = parts[2].split('\r\n\r\n')[1].trim().split('\r\n')
    expect(lines.length).toBeGreaterThan(1)
    for (const line of lines) expect(line.length).toBeLessThanOrEqual(76)
    expect(lines[0].length).toBe(76)
  })

  it('closes the multipart with the end boundary', () => {
    const { text, boundary } = parse(buildMimeMessage(base))
    expect(text.trimEnd().endsWith(`--${boundary}--`)).toBe(true)
  })

  it('handles a non-ASCII file name', () => {
    const { parts } = parse(buildMimeMessage({ ...base, filename: 'résumé.pdf' }))
    expect(parts[2]).toContain("filename*=UTF-8''r%C3%A9sum%C3%A9.pdf")
  })

  it('strips line breaks so nobody can add extra headers', () => {
    const { head } = parse(buildMimeMessage({ ...base, to: ['a@example.com\r\nBcc: x@evil.com'], filename: 'a"\r\nb.pdf' }))
    expect(head).not.toMatch(/^Bcc:/m)
    const { parts } = parse(buildMimeMessage({ ...base, filename: 'a"\r\nb.pdf' }))
    expect(parts[2]).toContain('filename="a\\"b.pdf"')
  })

  it('works with a big attachment', () => {
    const big = new Uint8Array(200_000).fill(7)
    const { parts } = parse(buildMimeMessage({ ...base, pdfBytes: big }))
    expect(bytesOf(parts[2].split('\r\n\r\n')[1].trim())).toEqual(big)
  })

  it('keeps non-English letters in an address instead of failing', () => {
    const raw = buildMimeMessage({ ...base, to: ['josé@example.com'] })
    const b64 = raw.replace(/-/g, '+').replace(/_/g, '/')
    const bytes = Uint8Array.from(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)), c => c.charCodeAt(0))
    expect(new TextDecoder().decode(bytes)).toContain('To: josé@example.com\r\n')
  })

  it('leaves an empty subject empty instead of writing a broken encoded word', () => {
    const { head } = parse(buildMimeMessage({ ...base, subject: '   ' }))
    expect(head.split('\r\n')).toContain('Subject: ')
  })
})
