import { describe, it, expect, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import type { TouchEvent } from 'react'
import { usePinch } from './usePinch'

const at = (...points: [number, number][]) => ({ touches: points.map(([clientX, clientY]) => ({ clientX, clientY })) }) as unknown as TouchEvent

describe('usePinch', () => {
  it('a pinch in of more than 60 px calls it once', () => {
    const onPinch = vi.fn()
    const { result } = renderHook(() => usePinch(onPinch))
    result.current.onTouchStart(at([0, 0], [200, 0]))
    result.current.onTouchMove(at([20, 0], [180, 0]))
    expect(onPinch).not.toHaveBeenCalled()
    result.current.onTouchMove(at([40, 0], [100, 0]))
    result.current.onTouchMove(at([50, 0], [60, 0]))
    expect(onPinch).toHaveBeenCalledTimes(1)
  })

  it('a one-finger drag, or fingers moving apart, does nothing', () => {
    const onPinch = vi.fn()
    const { result } = renderHook(() => usePinch(onPinch))
    result.current.onTouchStart(at([0, 0]))
    result.current.onTouchMove(at([0, 300]))
    result.current.onTouchEnd()
    result.current.onTouchStart(at([100, 0], [150, 0]))
    result.current.onTouchMove(at([0, 0], [300, 0]))
    expect(onPinch).not.toHaveBeenCalled()
  })

  it('a second finger that lands after the first still counts', () => {
    const onPinch = vi.fn()
    const { result } = renderHook(() => usePinch(onPinch))
    result.current.onTouchStart(at([0, 0]))
    result.current.onTouchStart(at([0, 0], [200, 0]))
    result.current.onTouchMove(at([0, 0], [100, 0]))
    expect(onPinch).toHaveBeenCalledTimes(1)
  })
})
