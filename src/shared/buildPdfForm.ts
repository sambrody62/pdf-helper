import {
  PDFCheckBox, PDFDropdown, PDFName, PDFOptionList, PDFRadioGroup, PDFTextField,
  drawObject, popGraphicsState, pushGraphicsState, translate,
  type PDFField, type PDFFont, type PDFForm, type PDFPage, type PDFRef, type PDFWidgetAnnotation,
} from 'pdf-lib'
import { safeText } from './buildPdfOverlays'
import type { FieldValues } from './types'

const isOn = (v: string | boolean) => (typeof v === 'boolean' ? v : !['', 'off', 'false', 'no'].includes(v.toLowerCase()))

/** pdf.js reports a radio's on-state name; pdf-lib selects by its /Opt label. Accept either. */
function selectRadio(field: PDFRadioGroup, value: string) {
  const options = field.getOptions()
  if (options.includes(value)) return field.select(value)
  const i = field.acroField.getOnValues().findIndex(n => n.decodeText() === value)
  if (i >= 0 && options[i] !== undefined) field.select(options[i])
}

/** Line breaks kept, cut to the box's letter limit (pdf-lib throws past it). */
function setText(field: PDFTextField, value: string, charset: Set<number>, font: PDFFont) {
  const text = value.split(/\r\n|\r|\n/).map(line => safeText(line, charset)).join('\n')
  const max = field.getMaxLength()
  const kept = max === undefined ? text : text.slice(0, max)
  field.setText(kept)
  if (field.isMultiline()) fitMultiline(field, kept, font)
}

const daSize = (field: PDFTextField) => Number(/([\d.]+) Tf/.exec(field.acroField.getDefaultAppearance() ?? '')?.[1] ?? 0)

/**
 * pdf-lib sizes multi-line boxes for one line, so later lines fall off.
 * If the box's size is automatic (0) or too big for all the lines, pick a
 * size where every line fits (max 12pt). A size that already fits is kept.
 */
function fitMultiline(field: PDFTextField, text: string, font: PDFFont) {
  const rect = field.acroField.getWidgets()[0]?.getRectangle()
  if (!rect) return
  const lines = text.split('\n')
  const pad = 4
  const byHeight = (rect.height - pad) / (lines.length * 1.2)
  const widest = Math.max(...lines.map(l => font.widthOfTextAtSize(l, 1)), 0.01)
  const fits = Math.min(byHeight, (rect.width - pad) / widest)
  const current = daSize(field)
  if (current > 0 && current <= fits) return
  field.setFontSize(Math.max(4, Math.min(12, fits)))
}

/**
 * A string answer that names one box's on-value ticks that box only (a
 * checkbox group, e.g. Yes/No). pdf-lib's check() only knows the first
 * box's on-value, so /V and each box's look are set directly.
 */
function setCheckBox(field: PDFCheckBox, value: string | boolean) {
  const widgets = field.acroField.getWidgets()
  const on = typeof value === 'string' ? widgets.map(w => w.getOnValue()).find(n => n?.decodeText() === value) : undefined
  if (!on) return isOn(value) ? field.check() : field.uncheck()
  field.acroField.dict.set(PDFName.of('V'), on)
  for (const w of widgets) w.setAppearanceState(w.getOnValue() === on ? on : PDFName.of('Off'))
}

/** Her answer is a choice's saved value; pdf-lib picks by the words shown. Accept either. */
function selectChoice(field: PDFDropdown | PDFOptionList, value: string) {
  const opt = field.acroField.getOptions().find(o => o.value.decodeText() === value)
  const text = opt ? (opt.display ?? opt.value).decodeText() : value
  if (field.getOptions().includes(text) || (field instanceof PDFDropdown && field.isEditable())) field.select(text)
}

function setValue(field: PDFField, value: string | boolean, charset: Set<number>, font: PDFFont) {
  if (field instanceof PDFTextField) setText(field, String(value), charset, font)
  else if (field instanceof PDFCheckBox) setCheckBox(field, value)
  else if (field instanceof PDFRadioGroup) selectRadio(field, String(value))
  else if (field instanceof PDFDropdown || field instanceof PDFOptionList) selectChoice(field, String(value))
}

function updateLook(field: PDFField, font: PDFFont) {
  if (!field.needsAppearancesUpdate()) return
  if (field instanceof PDFCheckBox || field instanceof PDFRadioGroup) field.updateAppearances()
  else if (field instanceof PDFTextField || field instanceof PDFDropdown || field instanceof PDFOptionList) {
    field.updateAppearances(font)
  }
}

/** Put her values into the real form boxes. A box that won't take its value is left as it was. */
export function fillFields(form: PDFForm, values: FieldValues, font: PDFFont): void {
  const charset = new Set(font.getCharacterSet())
  for (const [name, value] of Object.entries(values)) {
    const field = form.getFieldMaybe(name)
    if (!field) continue
    try { setValue(field, value, charset, font) } catch { /* bad value for this box: keep the original */ }
  }
  for (const field of form.getFields()) {
    try { updateLook(field, font) } catch { /* broken font or widget: keep the old look */ }
  }
}

/** pdf-lib's own flatten helpers; private in its types but public at runtime. */
interface FlattenHelpers {
  findWidgetPage(widget: PDFWidgetAnnotation): PDFPage
  findWidgetAppearanceRef(field: PDFField, widget: PDFWidgetAnnotation): PDFRef
}

function flattenOne(form: PDFForm, field: PDFField) {
  const helpers = form as unknown as FlattenHelpers
  const plan = field.acroField.getWidgets().map(widget => ({
    page: helpers.findWidgetPage(widget),
    ref: helpers.findWidgetAppearanceRef(field, widget),
    rect: widget.getRectangle(),
  }))
  for (const { page, ref, rect } of plan) {
    const key = page.node.newXObject('FlatWidget', ref)
    page.pushOperators(pushGraphicsState(), translate(rect.x, rect.y), drawObject(key), popGraphicsState())
  }
  form.removeField(field)
}

/**
 * Same as pdf-lib's form.flatten(), but one box at a time: a box that can't
 * be flattened (no page, no look) is skipped instead of failing the file.
 */
export function flattenFields(form: PDFForm): void {
  for (const field of form.getFields()) {
    try { flattenOne(form, field) } catch { /* leave this one box as a live field */ }
  }
}
