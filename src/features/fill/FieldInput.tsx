import type { CSSProperties } from 'react'
import { TALL, isBlankName } from '../../shared/blankLines'
import type { FormField } from '../../shared/types'
import { combStyle } from './comb'

interface Props {
  field: FormField
  value: string | boolean | undefined
  size: { width: number; height: number }
  onChange: (value: string | boolean) => void
  /** She said she'd find this answer later: the box gets a gentle mark. */
  later?: boolean
}

const fieldClass = (later?: boolean) => (later ? 'fill-field fill-later' : 'fill-field')

/** Smallest tap area for a finger, in screen pixels. */
const HIT = 44
/** In a digit box, the biggest a digit gets, as a share of the box width. */
const COMB_FONT = 0.75

/** Letter size in px: a blank line's own writing size (as the saved PDF draws it), else a share of the box. */
function fontFor(field: FormField, boxPx: number, pageHeight: number): number {
  const font = field.multiline ? pageHeight * 0.014 : isBlankName(field.name) ? boxPx / TALL : boxPx * 0.65
  return Math.max(6, Math.min(font, 32))
}

function place(field: FormField, size: Props['size']): CSSProperties {
  const { x, y, w, h } = field.box
  const boxPx = h * size.height
  const cell = field.comb ? (w * size.width) / field.comb : Infinity
  const font = Math.min(fontFor(field, boxPx, size.height), cell * COMB_FONT)
  return {
    left: `${x * size.width}px`,
    top: `${y * size.height}px`,
    width: `${w * size.width}px`,
    height: `${boxPx}px`,
    fontSize: `${font}px`,
    ...(field.comb ? combStyle(w * size.width, field.comb, font) : {}),
  }
}

/** A tap area at least HIT × HIT, centred on the box. */
function hitArea(field: FormField, size: Props['size']): CSSProperties {
  const { x, y, w, h } = field.box
  const [bw, bh] = [w * size.width, h * size.height]
  const [hw, hh] = [Math.max(HIT, bw), Math.max(HIT, bh)]
  return {
    left: `${x * size.width + bw / 2 - hw / 2}px`,
    top: `${y * size.height + bh / 2 - hh / 2}px`,
    width: `${hw}px`,
    height: `${hh}px`,
  }
}

/**
 * Checkbox or radio button, drawn at its real size inside a bigger tap area.
 * A lone checkbox saves true/false; a radio or a box in a checkbox group saves
 * its own value ('' when a group box is unticked).
 */
function ButtonInput({ field, value, size, onChange, later }: Props) {
  const { width, height } = place(field, size)
  const own = field.exportValue
  const name = own === undefined ? field.label : `${field.label}: ${field.exportLabel ?? own}`
  const checked = own === undefined ? value === true : value === own
  const pick = (on: boolean) => onChange(own === undefined ? on : on ? own : '')
  return (
    <label className="fill-hit" style={hitArea(field, size)}>
      <input type={field.type === 'radio' ? 'radio' : 'checkbox'} className={fieldClass(later)} style={{ width, height }}
        name={field.type === 'radio' ? `fill-${field.name}` : undefined} aria-label={name} data-field={field.name}
        checked={checked} onChange={e => pick(e.target.checked)} />
    </label>
  )
}

/** One real form box drawn as a real input. */
export function FieldInput(props: Props) {
  const { field, value, size, onChange } = props
  const className = fieldClass(props.later)
  const style = place(field, size)
  const label = field.label
  switch (field.type) {
    case 'checkbox':
    case 'radio':
      return <ButtonInput {...props} />
    case 'choice':
      return (
        <select className={className} style={style} aria-label={label} data-field={field.name}
          value={typeof value === 'string' ? value : ''} onChange={e => onChange(e.target.value)}>
          <option value="" />
          {(field.options ?? []).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      )
    case 'text': {
      const text = typeof value === 'string' ? value : ''
      if (field.multiline) {
        return <textarea className={className} style={style} aria-label={label} data-field={field.name}
          value={text} onChange={e => onChange(e.target.value)} />
      }
      return <input type="text" className={className} style={style} aria-label={label} data-field={field.name}
        maxLength={field.comb} value={text} onChange={e => onChange(e.target.value)} />
    }
  }
}
