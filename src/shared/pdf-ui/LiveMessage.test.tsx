import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { LiveMessage, type LiveMessageNotice } from './LiveMessage'

afterEach(cleanup)

const shown = (notice: LiveMessageNotice | null) => <LiveMessage notice={notice} onDismiss={() => {}} />

describe('LiveMessage', () => {
  it('keeps one empty status and one empty alert region on the page, so screen readers hear what goes in later', () => {
    render(shown(null))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
  })

  it('puts an error in the alert region and everything else in the status region, without swapping either', () => {
    const { rerender } = render(shown(null))
    const status = screen.getByRole('status')
    const alert = screen.getByRole('alert')
    rerender(shown({ text: 'Couldn’t save the PDF.', tone: 'error' }))
    expect(alert).toHaveTextContent('Couldn’t save the PDF.')
    expect(status).toBeEmptyDOMElement()
    rerender(shown({ text: 'PDF saved.', tone: 'success' }))
    expect(status).toHaveTextContent('PDF saved.')
    expect(alert).toBeEmptyDOMElement()
    expect(screen.getByRole('status')).toBe(status)
    expect(screen.getByRole('alert')).toBe(alert)
  })

  it('every message that stays on screen has an X; only a success that fades on its own has none', () => {
    const close = () => screen.queryByRole('button', { name: 'Close message' })
    const { rerender } = render(shown({ text: 'PDF saved.', tone: 'success' }))
    expect(close()).not.toBeInTheDocument()
    rerender(shown({ text: 'All set.', tone: 'success', action: { label: 'Undo', run: () => {} } }))
    expect(close()).toBeInTheDocument()
    rerender(shown({ text: '1 question to answer.', tone: 'info' }))
    expect(close()).toBeInTheDocument()
    rerender(shown({ text: 'You’re offline.', tone: 'warning' }))
    expect(close()).toBeInTheDocument()
  })
})
