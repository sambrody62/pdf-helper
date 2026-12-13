// Where a box's answer came from, and whether it is filled, waiting for her check, or typed by her.
// "Later" is not a status: it is read only from OpenDoc.laterFields.

export type Source =
  /** Her saved details (You → Your details); `private` for a private number (SSN, EIN, license). */
  | { kind: 'details'; private?: true }
  /** The form's instructions she added, with the page when known. */
  | { kind: 'instructions'; page?: number }
  /** A note she typed about this form. */
  | { kind: 'note' }
  /** Something she told us (an answer to a question, or a fact she typed). */
  | { kind: 'answer' }
  /** One of her papers, with the page when known. */
  | { kind: 'paper'; title: string; page?: number }
  /** The AI gave no source: only ever a suggestion for her to check. */
  | { kind: 'guess' }

export type FieldStatus =
  /** Filled in for her; the value is in `fields`. */
  | { kind: 'filled'; source: Source }
  /** A suggestion waiting for her check; nothing is in `fields` until she accepts it. */
  | { kind: 'review'; value: string | boolean; source: Source }
  /** She typed or picked it herself; filling never changes it. */
  | { kind: 'typed' }

/** One answer to fill in, with where it came from. */
export interface SourcedValue {
  name: string
  value: string | boolean
  source: Source
}

const at = (page?: number) => (page ? `, page ${page}` : '')

/** The words under a box that say where its answer came from. */
export function sourceLine(source: Source): string {
  switch (source.kind) {
    case 'details': return source.private ? 'From You' : 'From your details'
    case 'instructions': return `From the form’s instructions${at(source.page)}`
    case 'note': return 'From your note'
    case 'answer': return 'You told us this'
    case 'paper': return `From ${source.title}${at(source.page)}`
    case 'guess': return 'Our best guess'
  }
}

/** The words for a box's status, or undefined when it has none. */
export function statusLine(status: FieldStatus | undefined): string | undefined {
  if (!status) return undefined
  return status.kind === 'typed' ? 'You typed this' : sourceLine(status.source)
}
