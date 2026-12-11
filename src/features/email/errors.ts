export type EmailErrorKind =
  | 'notSetUp'
  | 'offline'
  | 'cancelled'
  | 'popupBlocked'
  | 'expired'
  | 'tooBig'
  | 'failed'
  | 'noPdf'
  | 'noPermission'

export class EmailError extends Error {
  readonly kind: EmailErrorKind
  constructor(kind: EmailErrorKind) {
    super(kind)
    this.kind = kind
  }
}

/** What to click on Google's "hasn't verified this app" screen. */
export const GOOGLE_WARNING_STEPS =
  "If Google says it hasn't verified this app, that's OK. Click Continue (or Advanced, then Go to PDF Helper). " +
  'Then tick the box to let it send email.'

const MESSAGES: Record<EmailErrorKind, string> = {
  notSetUp:
    "Email isn't turned on in this app yet. Press Save to keep the PDF, then attach it to an email in Gmail. " +
    'Ask the person who set up this app to turn on email.',
  offline: "You're not online. Connect to the internet, then press Send again.",
  cancelled: `You closed the Google sign-in. Press Send to try again. ${GOOGLE_WARNING_STEPS}`,
  popupBlocked: 'The Google sign-in window was blocked. Allow pop-ups for this app, then press Send again.',
  expired: 'Your Gmail sign-in ran out. Press Send to sign in again.',
  tooBig: 'This PDF is too big to email. Gmail allows up to 25 MB.',
  failed: "Gmail didn't send it. Wait a minute, then press Send again.",
  noPdf: "We couldn't get the PDF ready. Close this and try again.",
  noPermission: "Google didn't let this app send email. Press Send, then tick the box to let it send email for you.",
}

export function messageFor(e: unknown): string {
  if (e instanceof EmailError) return MESSAGES[e.kind]
  return "Gmail didn't send it. Close this, press Email again, and try once more. " +
    'If it still fails, press Save and attach the PDF in Gmail.'
}
