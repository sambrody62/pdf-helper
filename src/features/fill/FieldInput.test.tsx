/// <reference types="node" />
import { describe, it, expect, vi, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { cleanup, render, screen } from '@testing-library/react'
import { FieldInput } from './FieldInput'
import type { FormField } from '../../shared/types'

afterEach(cleanup)

const SIZE = { width: 600, height: 800 }
const show = (field: FormField, value = '') => {
  render(<FieldInput field={field} value={value} size={SIZE} onChange={vi.fn()} state="empty" />)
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
    // Less the 1 px left border, so each digit sits in the middle of its box.
    expect(parseFloat(input.style.paddingLeft)).toBeCloseTo((20 - 0.556 * 10.4) / 2 - 1, 1)
    expect(input).toHaveAttribute('maxLength', '3')
    // The spacing after the last digit (and the border) gets room past the box, cut off from view,
    // so the first digit never scrolls out of sight while she types.
    const extra = (20 - 0.556 * 10.4) / 2 + 2
    expect(parseFloat(input.style.width)).toBeCloseTo(60 + extra, 1)
    expect(input.style.clipPath).toBe(`inset(0px ${extra}px 0px 0px)`)
  })

  it('keeps digits smaller than their printed box, with room around each one', () => {
    // 9 boxes in 90 px: 10 px each. The box is tall (26 px), but digits stay at 3/4 of a box wide.
    const box = { x: 0.1, y: 0.5, w: 0.15, h: 0.04 }
    const input = show({ name: 'f1_14', label: 'EIN', type: 'text', source: 0, box, comb: 9 }, '12')
    expect(parseFloat(input.style.fontSize)).toBeCloseTo(7.5)
    expect(parseFloat(input.style.letterSpacing)).toBeCloseTo(10 - 0.556 * 7.5, 1)
  })

  it('draws form boxes and placed words in Helvetica, beating the app font on inputs', () => {
    // Vitest blanks CSS imports, so read the file. `.ph-theme input { font: inherit }` would win
    // over a plain `.fill-field`, and digit-box spacing is worked out for Helvetica digits.
    const css = readFileSync(`${process.cwd()}/src/features/fill/fill.css`, 'utf8')
    for (const cls of ['fill-field', 'fill-text']) {
      expect(css).toMatch(new RegExp(`\\.ph-theme \\.${cls}\\s*\\{[^}]*font-family:\\s*Helvetica, Arial, Arimo`))
    }
  })
})
