import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import type { FormField } from './types'

const doc = vi.hoisted(() => ({ pdf: null as unknown }))
vi.mock('./DocContext', () => ({ useDoc: () => ({ pdf: doc.pdf }) }))
const read = vi.hoisted(() => vi.fn())
vi.mock('./formFields', () => ({ readFormData: read }))
const blanks = vi.hoisted(() => vi.fn())
vi.mock('./readBlanks', () => ({ readBlanks: blanks }))

import { useFormFields, useFormValues } from './useFormFields'

const field: FormField = { name: 'First', label: 'First', type: 'text', source: 0, box: { x: 0, y: 0, w: 0.1, h: 0.1 } }
const blank: FormField = { ...field, name: 'blank:p0:1@0,0,1000,1000', label: 'Case No.' }

describe('useFormFields', () => {
  beforeEach(() => {
    read.mockReset()
    read.mockResolvedValue({ fields: [field], values: { First: 'Ann' } })
    blanks.mockReset()
    blanks.mockResolvedValue([])
  })

  it('is null while no PDF is loaded', () => {
    doc.pdf = null
    expect(renderHook(() => useFormFields()).result.current).toBeNull()
  })

  it('reads the boxes once per PDF and shares them', async () => {
    doc.pdf = { id: 'a' }
    const one = renderHook(() => useFormFields())
    const two = renderHook(() => useFormValues())
    await waitFor(() => expect(one.result.current).toEqual([field]))
    await waitFor(() => expect(two.result.current).toEqual({ First: 'Ann' }))
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('gives an empty list if the boxes cannot be read', async () => {
    doc.pdf = { id: 'broken' }
    read.mockRejectedValue(new Error('bad'))
    const { result } = renderHook(() => useFormFields())
    await waitFor(() => expect(result.current).toEqual([]))
  })

  it('adds the blank lines after the real boxes once they are read', async () => {
    doc.pdf = { id: 'court' }
    let done: (f: FormField[]) => void = () => {}
    blanks.mockReturnValue(new Promise(r => { done = r }))
    const { result } = renderHook(() => useFormFields())
    await waitFor(() => expect(result.current).toEqual([field]))
    done([blank])
    await waitFor(() => expect(result.current).toEqual([field, blank]))
  })

  it('leaves out blank lines that cannot be read', async () => {
    doc.pdf = { id: 'odd' }
    blanks.mockRejectedValue(new Error('bad drawing'))
    const { result } = renderHook(() => useFormFields())
    await waitFor(() => expect(result.current).toEqual([field]))
  })
})
