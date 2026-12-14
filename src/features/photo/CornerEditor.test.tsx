import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { CornerEditor } from './CornerEditor'
import type { Quad } from './homography'

afterEach(cleanup)

const photo = { img: { data: new Uint8ClampedArray(4), width: 200, height: 100 }, url: 'data:,' }
const quad: Quad = [{ x: 10, y: 10 }, { x: 190, y: 10 }, { x: 190, y: 90 }, { x: 10, y: 90 }]

describe('CornerEditor', () => {
  it('names each corner dot and moves it with the arrow keys', () => {
    const onChange = vi.fn()
    render(<CornerEditor photo={photo} quad={quad} onChange={onChange} />)
    fireEvent.keyDown(screen.getByRole('button', { name: /top right corner/i }), { key: 'ArrowRight' })
    expect(onChange).toHaveBeenCalledWith([quad[0], { x: 192, y: 10 }, quad[2], quad[3]])
    fireEvent.keyDown(screen.getByRole('button', { name: /bottom left corner/i }), { key: 'ArrowDown' })
    expect(onChange).toHaveBeenLastCalledWith([quad[0], quad[1], quad[2], { x: 10, y: 91 }])
  })

  it('keeps a corner on the picture', () => {
    const onChange = vi.fn()
    render(<CornerEditor photo={photo} quad={[{ x: 0, y: 0 }, quad[1], quad[2], quad[3]]} onChange={onChange} />)
    fireEvent.keyDown(screen.getByRole('button', { name: /top left corner/i }), { key: 'ArrowUp' })
    expect(onChange).toHaveBeenCalledWith([{ x: 0, y: 0 }, quad[1], quad[2], quad[3]])
  })
})
