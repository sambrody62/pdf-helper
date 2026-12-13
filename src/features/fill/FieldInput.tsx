import type { CSSProperties } from 'react'
import { TALL, isBlankName } from '../../shared/blankLines'
import type { FormField } from '../../shared/types'
import { combStyle } from './comb'
import { ReviewText } from './ReviewText'

/** What a box shows: empty, filled, a suggestion waiting for her check, or left for later. */
export type BoxState = 'empty' | 'filled' | 'review' | 'later'

interface Props {
  field: FormField
  value: string | boolean | undefined
  size: { width: number; height: number }
  onChange: (value: string | boolean) => void
  /** Drawn on the box as `data-state`. In 'review', `value` is the suggestion. */
  state: BoxState
  /** She kept the suggestion in a 'review' box. */
  onAccept?: () => void
  /** The page image already shows words saved in the PDF here, so the box hides them under its own. */
  covers?: boolean
  /** The open question is about this box: it shows as waiting and points to the card. */
  asked?: boolean
}

/** `data-state`, plus the link to the open question's card when it is about this box. */
const marks = ({ state, asked }: Props) =>
  ({ 'data-state': asked ? 'review' : state, 'aria-describedby': asked ? 'active-question' : undefined })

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
 * its own value ('' when a group box is unticked). Clicking the suggested button keeps the suggestion.
 */
function ButtonInput(props: Props) {
  const { field, value, size, onChange, state, onAccept } = props
  const { width, height } = place(field, size)
  const own = field.exportValue
  const radio = field.type === 'radio'
  const name = own === undefined ? field.label : `${field.label}: ${field.exportLabel ?? own}`
  const checked = own === undefined ? value === true : value === own
  const keep = state === 'review' && checked
  const pick = (on: boolean) => onChange(own === undefined ? on : on ? own : '')
  return (
    <label className="fill-hit" style={hitArea(field, size)}>
      <input type={radio ? 'radio' : 'checkbox'} className="fill-field" {...marks(props)} style={{ width, height }}
        name={radio ? `fill-${field.name}` : undefined} aria-label={name} data-field={field.name}
        checked={checked} onChange={e => (keep ? onAccept?.() : pick(e.target.checked))}
        // A picked radio button sends no change when clicked again.
        onClick={radio && keep ? onAccept : undefined} />
    </label>
  )
}

/** Stands for the suggestion in a dropdown, so picking the suggested choice itself is a change. */
const SUGGESTED = '\u0000suggested'

/** A dropdown. In 'review' it shows the suggestion; picking that choice keeps it, any other is hers. */
function ChoiceInput(props: Props) {
  const { field, value, size, onChange, state, onAccept } = props
  const picked = typeof value === 'string' ? value : ''
  const waiting = state === 'review' && !!picked
  const options = field.options ?? []
  const change = (v: string) => {
    if (v === SUGGESTED) return
    if (waiting && v === picked) onAccept?.()
    else onChange(v)
  }
  return (
    <select className="fill-field" style={place(field, size)} aria-label={field.label} data-field={field.name} {...marks(props)}
      data-covers={props.covers || undefined} value={waiting ? SUGGESTED : picked} onChange={e => change(e.target.value)}>
      {waiting && <option hidden value={SUGGESTED}>{options.find(o => o.value === picked)?.label ?? picked}</option>}
      <option value="" />
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}

/** One real form box drawn as a real input. */
export function FieldInput(props: Props) {
  const { field, value, size, onChange, state } = props
  const className = 'fill-field'
  const style = place(field, size)
  const label = field.label
  switch (field.type) {
    case 'checkbox':
    case 'radio':
      return <ButtonInput {...props} />
    case 'choice':
      return <ChoiceInput {...props} />
    case 'text': {
      const text = typeof value === 'string' ? value : ''
      if (state === 'review') {
        return <ReviewText key={text} suggestion={text} multiline={field.multiline} className={className} style={style}
          label={label} name={field.name} maxLength={field.comb} describedBy={marks(props)['aria-describedby']}
          onChange={onChange} onAccept={() => props.onAccept?.()} />
      }
      if (field.multiline) {
        return <textarea className={className} style={style} aria-label={label} data-field={field.name} {...marks(props)}
          data-covers={props.covers || undefined} value={text} onChange={e => onChange(e.target.value)} />
      }
      return <input type="text" className={className} style={style} aria-label={label} data-field={field.name} {...marks(props)}
        data-covers={props.covers || undefined} maxLength={field.comb} value={text} onChange={e => onChange(e.target.value)} />
    }
  }
}
