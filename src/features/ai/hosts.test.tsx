import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect, type ReactNode } from 'react'
import { DocProvider, useDoc } from '../../shared/DocContext'
import { renderWithEscape } from '../../shared/escape/testUtils'
import { AiFillHost, DetailsFillHost, MyDetailsHost } from './index'

vi.mock('../../shared/pdfjs', () => ({
  loadPdf: () => ({ promise: Promise.resolve({ numPages: 1 }), destroy: () => {} }),
}))
vi.mock('./describeFields', () => ({ readAiFields: vi.fn(async () => []) }))

function WithDoc({ children }: { children: ReactNode }) {
  const { state, dispatch } = useDoc()
  useEffect(() => { dispatch({ type: 'open', name: 'a.pdf', bytes: new Uint8Array([1]), pageCount: 1 }) }, [dispatch])
  return state.doc ? children : null
}

const show = (host: ReactNode) => renderWithEscape(<DocProvider><WithDoc>{host}</WithDoc></DocProvider>)

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('AI bridge hosts: the window without its button', () => {
  it('MyDetailsHost shows My details at once and Escape closes it', async () => {
    const onClose = vi.fn()
    show(<MyDetailsHost onClose={onClose} />)
    expect(await screen.findByRole('dialog', { name: 'My details' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'My details' })).not.toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('DetailsFillHost shows Fill my details at once and Close closes it', async () => {
    const onClose = vi.fn()
    show(<DetailsFillHost onClose={onClose} />)
    expect(await screen.findByRole('dialog', { name: 'Fill my details' })).toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('AiFillHost shows Fill with AI at once and Escape closes it', async () => {
    const onClose = vi.fn()
    show(<AiFillHost onClose={onClose} />)
    expect(await screen.findByRole('dialog', { name: 'Fill with AI' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
