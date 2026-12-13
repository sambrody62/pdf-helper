import { describe, expect, it } from 'vitest'
import { canRetry, EmailError, messageFor } from './errors'

describe('messageFor', () => {
  it('gives a plain sentence for each problem', () => {
    expect(messageFor(new EmailError('offline'))).toMatch(/not online/)
    expect(messageFor(new EmailError('cancelled'))).toMatch(/Press Try again\./)
    expect(messageFor(new EmailError('expired'))).toMatch(/Press Try again to sign in again/)
    expect(messageFor(new EmailError('tooBig'))).toMatch(/25 MB/)
  })

  it('says what to do when email is not turned on', () => {
    expect(messageFor(new EmailError('notSetUp'))).toBe(
      "Email isn't turned on in this app yet. Press Save PDF to keep the PDF, then attach it to an email in Gmail. " +
        'Ask the person who set up this app to turn on email.',
    )
  })

  it('explains the Google warning when she closed the sign-in', () => {
    const m = messageFor(new EmailError('cancelled'))
    expect(m).toMatch(/hasn't verified this app/)
    expect(m).toMatch(/Continue/)
    expect(m).toMatch(/Go to PDF Helper/)
  })

  it('never shows tech words', () => {
    const kinds = ['notSetUp', 'offline', 'cancelled', 'popupBlocked', 'expired', 'tooBig', 'failed', 'noPdf', 'noPermission'] as const
    for (const k of kinds) expect(messageFor(new EmailError(k))).not.toMatch(/token|OAuth|API|export/i)
  })

  it('has a fallback for unknown errors that gives a way out', () => {
    expect(messageFor(new Error('boom'))).toBe(
      "Gmail didn't send it. Press Try again. " +
        'If it still fails, press Save PDF and attach the PDF in Gmail.',
    )
  })

  it("never names the dock's Send button, which now opens the Send panel", () => {
    const kinds = ['notSetUp', 'offline', 'cancelled', 'popupBlocked', 'expired', 'tooBig', 'failed', 'noPdf', 'noPermission'] as const
    for (const k of kinds) expect(messageFor(new EmailError(k))).not.toMatch(/press Send\b|press Save(?! PDF)\b/i)
  })
})

describe('canRetry', () => {
  it('is true when pressing Try again can help, and false when it cannot', () => {
    for (const k of ['offline', 'cancelled', 'popupBlocked', 'expired', 'failed', 'noPermission'] as const) {
      expect(canRetry(new EmailError(k))).toBe(true)
    }
    for (const k of ['notSetUp', 'tooBig', 'noPdf'] as const) expect(canRetry(new EmailError(k))).toBe(false)
    expect(canRetry(new Error('boom'))).toBe(true)
  })
})
