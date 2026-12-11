export interface MimeInput {
  to: string[]
  subject: string
  body: string
  filename: string
  pdfBytes: Uint8Array
}

const CRLF = '\r\n'
const encoder = new TextEncoder()
/** Max UTF-8 bytes per encoded word, so each word stays under 75 chars. */
const WORD_BYTES = 42

const noBreaks = (s: string) => s.replace(/[\r\n]+/g, '')

function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(bin)
}

function wrap76(b64: string): string {
  const lines: string[] = []
  for (let i = 0; i < b64.length; i += 76) lines.push(b64.slice(i, i + 76))
  return lines.join(CRLF)
}

/** RFC 2047 encoded words, split on whole characters, folded with CRLF + space. */
export function encodeHeaderWords(text: string): string {
  if (text.trim() === '') return ''
  const words: string[] = []
  let chunk = ''
  for (const ch of text) {
    if (chunk && encoder.encode(chunk + ch).length > WORD_BYTES) {
      words.push(chunk)
      chunk = ''
    }
    chunk += ch
  }
  if (chunk || words.length === 0) words.push(chunk)
  return words.map(w => `=?UTF-8?B?${bytesToBase64(encoder.encode(w))}?=`).join(`${CRLF} `)
}

function fileParams(filename: string): { name: string; disposition: string } {
  const clean = noBreaks(filename) || 'document.pdf'
  if (/^[\x20-\x7e]*$/.test(clean)) {
    const quoted = `"${clean.replace(/["\\]/g, '\\$&')}"`
    return { name: `name=${quoted}`, disposition: `filename=${quoted}` }
  }
  return {
    name: `name="${encodeHeaderWords(clean)}"`,
    disposition: `filename*=UTF-8''${encodeURIComponent(clean)}`,
  }
}

function attachmentPart(filename: string, pdfBytes: Uint8Array): string[] {
  const { name, disposition } = fileParams(filename)
  return [
    `Content-Type: application/pdf; ${name}`,
    `Content-Disposition: attachment; ${disposition}`,
    'Content-Transfer-Encoding: base64',
    '',
    wrap76(bytesToBase64(pdfBytes)),
  ]
}

function toBase64Url(text: string): string {
  return bytesToBase64(encoder.encode(text)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** An RFC 2822 message with the PDF attached, as base64url for Gmail's `raw`. */
export function buildMimeMessage({ to, subject, body, filename, pdfBytes }: MimeInput): string {
  const boundary = `pdf-${crypto.randomUUID().replace(/-/g, '')}`
  const lines = [
    `To: ${to.map(noBreaks).join(', ')}`,
    `Subject: ${encodeHeaderWords(noBreaks(subject))}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    wrap76(bytesToBase64(encoder.encode(body))),
    `--${boundary}`,
    ...attachmentPart(filename, pdfBytes),
    `--${boundary}--`,
    '',
  ]
  return toBase64Url(lines.join(CRLF))
}
