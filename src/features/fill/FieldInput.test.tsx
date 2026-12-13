import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { FieldInput } from './FieldInput'
import type { FormField } from '../../shared/types'

afterEach(cleanup)

const SIZE = { width: 600, height: 800 }
const show = (field: FormField, value = '') => {
  render(<FieldInput field={field} value={value} size={SIZE} onChange={vi.fn()} />)
  return screen.getByRole('textbox', { name: field.label })
}

describe('FieldInput', () => {
  it('writes on a blank line at the line’s own letter size, as the saved PDF does', () => {
    // A line box 20.8 px tall holds writing 16 px tall (box height / 1.3).
    const box = { x: 0.1, y: 0.5, w: 0.5, h: 0.026 }
    const input = show({ name: 'blank:p0:1@1000,5000,5000,260', label: 'Name', type: 'text', source: 0, box }, 'Jane')
    expect(input.style.fontSize).toBe('16px')
  })

  it('keeps the usual size in a real form box', () => {
    const input = show({ name: 'f1_01', label: 'Name', type: 'text', source: 0, box: { x: 0.1, y: 0.5, w: 0.5, h: 0.026 } })
    expect(parseFloat(input.style.fontSize)).toBeCloseTo(20.8 * 0.65)
  })

  it('spreads digits one per printed box in a digit-box (comb) field, and takes no more digits than boxes', () => {
    // 3 boxes in 60 px: 20 px each. Letters 10.4 px, a digit about .556 of that wide.
    const box = { x: 0.1, y: 0.5, w: 0.1, h: 0.02 }
    const input = show({ name: 'f1_11', label: 'SSN part 1', type: 'text', source: 0, box, comb: 3 }, '123')
    expect(parseFloat(input.style.letterSpacing)).toBeCloseTo(20 - 0.556 * 10.4, 1)
    expect(parseFloat(input.style.paddingLeft)).toBeCloseTo((20 - 0.556 * 10.4) / 2, 1)
    expect(input).toHaveAttribute('maxLength', '3')
    // The spacing after the last digit (and the border) gets room past the box, cut off from view,
    // so the first digit never scrolls out of sight while she types.
    const extra = (20 - 0.556 * 10.4) / 2 + 2
    expect(parseFloat(input.style.width)).toBeCloseTo(60 + extra, 1)
    expect(input.style.clipPath).toBe(`inset(0px ${extra}px 0px 0px)`)
  })
})
