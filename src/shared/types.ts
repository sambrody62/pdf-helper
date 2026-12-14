// Shared contracts between features. Every feature reads and writes the
// document only through these shapes and the actions in docReducer.ts.

import type { FieldStatus } from './fieldStatus'
import type { FillJournal } from './fillUndo'
import type { PageRead } from './photoRead'

export type Rotation = 0 | 90 | 180 | 270

/** One page in the working document, in display order. */
export interface PageRef {
  /** Stable id; survives reorder and delete of other pages. */
  id: string
  /** 0-based page index in the ORIGINAL opened PDF. */
  source: number
  /** Extra clockwise rotation the user added (on top of the PDF's own). */
  rotation: Rotation
}

/**
 * Position on a page as fractions (0–1) of the page as pdf.js shows it with
 * NO user rotation applied (the PDF's own /Rotate IS applied).
 * Origin is the top-left corner. A user rotation turns the page and
 * everything on it together, so overlay positions never change on rotate.
 */
export interface Box {
  x: number
  y: number
  w: number
  h: number
}

interface OverlayBase {
  id: string
  pageId: string
  box: Box
}

export interface TextOverlay extends OverlayBase {
  kind: 'text'
  text: string
  /** Font size as a fraction of page height (keeps size when zooming). */
  fontSize: number
}

export interface CheckOverlay extends OverlayBase {
  kind: 'check'
}

export interface SignatureOverlay extends OverlayBase {
  kind: 'signature'
  /** PNG data URL with transparent background. */
  dataUrl: string
}

export type Overlay = TextOverlay | CheckOverlay | SignatureOverlay

/** Values for real (AcroForm) form boxes, keyed by the field's full name. */
export type FieldValues = Record<string, string | boolean>

/** What a click on a page does. */
export type Tool =
  | { kind: 'select' }
  | { kind: 'text' }
  | { kind: 'check' }
  /** Places today's date as ordinary typed text. */
  | { kind: 'date' }
  | { kind: 'signature'; dataUrl: string; aspect: number }

/** A box the AI asked about, kept so Save and Email can say it is still empty. */
export interface AskedBox {
  name: string
  /** Plain words for the box, e.g. "County". */
  label: string
  /** The page it is on, to scroll to when the box isn't drawn yet. */
  pageId?: string
}

export interface OpenDoc {
  name: string
  /** Original file bytes. Never mutated. */
  bytes: Uint8Array
  pages: PageRef[]
  overlays: Overlay[]
  fields: FieldValues
  /** Boxes the AI asked her about. */
  askedFields: AskedBox[]
  /** Boxes she said "I'll find it later" for, until they get an answer. */
  laterFields: string[]
  /** Each box's status by field name: filled (with its source), waiting for her check, or typed by her. */
  status: Record<string, FieldStatus>
  /**
   * Photo pages the AI read since the file was opened, by page index in the ORIGINAL PDF. They win over a
   * reading the file already carries, and go into the saved copy's photo note.
   */
  photoRead?: Record<number, PageRead>
}

export interface DocState {
  doc: OpenDoc | null
  tool: Tool
  selectedOverlayId: string | null
  /** True when fields, marks or pages changed since the file was opened or last saved. */
  dirty: boolean
  /** The last Fill, for Undo; gone once she starts another Fill, saves or closes the PDF. */
  lastFill?: FillJournal
}

/** One pick in a dropdown or button group: what is saved, and the words she sees. */
export interface FieldChoice {
  value: string
  label: string
}

/**
 * A real form box found in the PDF (read by pdf.js).
 * Values in `FieldValues`: text and dropdown → string (a choice's `value`);
 * lone checkbox → true/false; radio and checkbox group → the picked `exportValue`
 * ('' or missing means none).
 */
export interface FormField {
  name: string
  type: 'text' | 'checkbox' | 'radio' | 'choice'
  /** Page index in the ORIGINAL PDF. */
  source: number
  box: Box
  /** Plain words for what the box asks, e.g. "First name" or "Box 3 on page 1". */
  label: string
  /** The heading of the part of the page the box is in, e.g. "Employers Only". */
  section?: string
  /** For a box in a table: the words at the start of its row, e.g. "5a. Salary or wages". */
  row?: string
  /** Dropdown choices. */
  options?: FieldChoice[]
  /**
   * The value this button sets: every radio button, and each box in a checkbox
   * group (several boxes, one name, different on-values). Missing on a lone checkbox.
   */
  exportValue?: string
  /** The words beside this button, e.g. "Married" for exportValue "1". */
  exportLabel?: string
  multiline?: boolean
  /** A row of printed digit boxes (a comb field): how many boxes, one character each. */
  comb?: number
  /** The most letters the box takes, when the PDF sets a limit (the saved PDF cuts off the rest). */
  maxLength?: number
  /** A line (or box to tick) found in a photo of a paper. */
  photo?: true
  /** A photo line the AI read from the picture: its label and section are the printed words (photoRead.ts). */
  read?: true
  /** The AI read this photo line as someone else's to fill in (office use, the other party, a lawyer…). */
  theirs?: true
}
