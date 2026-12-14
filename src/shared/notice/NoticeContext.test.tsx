import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LiveMessage } from '../pdf-ui/LiveMessage'
import { NoticeProvider, useNotice, type Notice } from './NoticeContext'

afterEach(() => { cleanup(); vi.useRealTimers() })

/** One "feature" with a button that says something. */
function Speaker({ label, notice }: { label: string; notice: Notice }) {
  const { say } = useNotice()
  return <button type="button" onClick={() => say(notice)}>{label}</button>
}

function Shown() {
  const { notice, dismiss } = useNotice()
  return <LiveMessage notice={notice} onDismiss={dismiss} />
}

function setup(...speakers: { label: string; notice: Notice }[]) {
  return render(<NoticeProvider>{speakers.map(s => <Speaker key={s.label} {...s} />)}<Shown /></NoticeProvider>)
}

describe('the one live message', () => {
  it('two features calling say share one message', () => {
    setup({ label: 'save', notice: { text: 'PDF saved.', tone: 'success' } }, { label: 'mail', notice: { text: 'Getting it ready.', tone: 'info' } })
    fireEvent.click(screen.getByRole('button', { name: 'save' }))
    expect(screen.getByRole('status')).toHaveTextContent('PDF saved.')
    fireEvent.click(screen.getByRole('button', { name: 'mail' }))
    expect(screen.getAllByRole('status')).toHaveLength(1)
    expect(screen.getByRole('status')).toHaveTextContent('Getting it ready.')
  })

  it('a success message fades after 6 seconds', () => {
    vi.useFakeTimers()
    setup({ label: 'save', notice: { text: 'PDF saved.', tone: 'success' } })
    fireEvent.click(screen.getByRole('button', { name: 'save' }))
    act(() => { vi.advanceTimersByTime(5900) })
    expect(screen.getByRole('status')).toHaveTextContent('PDF saved.')
    act(() => { vi.advanceTimersByTime(200) })
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('a success message with a button (like Undo) stays until the next one, so there is time to press it', () => {
    vi.useFakeTimers()
    setup({ label: 'fill', notice: { text: 'All set.', tone: 'success', action: { label: 'Undo', run: () => {} } } })
    fireEvent.click(screen.getByRole('button', { name: 'fill' }))
    act(() => { vi.advanceTimersByTime(60_000) })
    expect(screen.getByRole('status')).toHaveTextContent('All set.')
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
  })

  it('an info message stays until the next one replaces it', () => {
    vi.useFakeTimers()
    setup({ label: 'info', notice: { text: 'Reading your paper.', tone: 'info' } })
    fireEvent.click(screen.getByRole('button', { name: 'info' }))
    act(() => { vi.advanceTimersByTime(60_000) })
    expect(screen.getByRole('status')).toHaveTextContent('Reading your paper.')
  })

  it('an error stays after 6 seconds, is read out as an alert, and goes on X', () => {
    vi.useFakeTimers()
    setup({ label: 'fail', notice: { text: 'Couldn’t save the PDF. Try again.', tone: 'error' } })
    fireEvent.click(screen.getByRole('button', { name: 'fail' }))
    act(() => { vi.advanceTimersByTime(10_000) })
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t save the PDF.')
    fireEvent.click(screen.getByRole('button', { name: 'Close message' }))
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
  })

  it('a warning stays too, as a status with an X', () => {
    vi.useFakeTimers()
    setup({ label: 'warn', notice: { text: 'Two people are on this form.', tone: 'warning' } })
    fireEvent.click(screen.getByRole('button', { name: 'warn' }))
    act(() => { vi.advanceTimersByTime(10_000) })
    expect(screen.getByRole('status')).toHaveTextContent('Two people')
    expect(screen.getByRole('button', { name: 'Close message' })).toBeInTheDocument()
  })

  it('an action button runs its job and clears the message', () => {
    const run = vi.fn()
    setup({ label: 'fail', notice: { text: 'Couldn’t save the PDF.', tone: 'error', action: { label: 'Try again', run } } })
    fireEvent.click(screen.getByRole('button', { name: 'fail' }))
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(run).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
  })

  it('a new success message gets its own 6 seconds', () => {
    vi.useFakeTimers()
    setup({ label: 'one', notice: { text: 'PDF saved.', tone: 'success' } }, { label: 'two', notice: { text: 'Sent to mom@x.com.', tone: 'success' } })
    fireEvent.click(screen.getByRole('button', { name: 'one' }))
    act(() => { vi.advanceTimersByTime(4000) })
    fireEvent.click(screen.getByRole('button', { name: 'two' }))
    act(() => { vi.advanceTimersByTime(4000) })
    expect(screen.getByRole('status')).toHaveTextContent('Sent to mom@x.com.')
  })

  it('useNotice needs the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<Shown />)).toThrow(/NoticeProvider/)
  })
})
