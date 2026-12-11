import { describe, it, expect, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DATE_DRAG_TYPE } from '../../shared/dateTool'
import { renderWithDoc } from './testHarness'
import { FillTools } from './FillTools'

vi.mock('../../shared/DocContext', async () => (await import('./testHarness')).docContextMock)

describe('FillTools', () => {
  it('picks the Type text tool and shows it is on', async () => {
    const { current } = renderWithDoc(<FillTools />)
    const button = screen.getByRole('button', { name: 'Type text' })
    expect(button).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(button)
    expect(current().tool).toEqual({ kind: 'text' })
    expect(button).toHaveAttribute('aria-pressed', 'true')
  })

  it('picks the Checkmark tool', async () => {
    const { current } = renderWithDoc(<FillTools />)
    await userEvent.click(screen.getByRole('button', { name: 'Checkmark' }))
    expect(current().tool).toEqual({ kind: 'check' })
    expect(screen.getByRole('button', { name: 'Checkmark' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Type text' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('picks the Date tool with a tap or with the keyboard', async () => {
    const { current } = renderWithDoc(<FillTools />)
    const button = screen.getByRole('button', { name: "Today's date" })
    await userEvent.click(button)
    expect(current().tool).toEqual({ kind: 'date' })
    expect(button).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(button)
    expect(current().tool).toEqual({ kind: 'select' })
    button.focus()
    await userEvent.keyboard('{Enter}')
    expect(current().tool).toEqual({ kind: 'date' })
  })

  it('the Date button can be dragged onto a page', () => {
    renderWithDoc(<FillTools />)
    const button = screen.getByRole('button', { name: "Today's date" })
    expect(button).toHaveAttribute('draggable', 'true')
    const setData = vi.fn()
    fireEvent.dragStart(button, { dataTransfer: { setData, effectAllowed: 'all' } })
    expect(setData).toHaveBeenCalledWith(DATE_DRAG_TYPE, expect.any(String))
    expect(screen.getByRole('button', { name: 'Type text' })).not.toHaveAttribute('draggable', 'true')
  })

  it('a second click turns the tool off', async () => {
    const { current } = renderWithDoc(<FillTools />)
    const button = screen.getByRole('button', { name: 'Checkmark' })
    await userEvent.click(button)
    await userEvent.click(button)
    expect(current().tool).toEqual({ kind: 'select' })
  })
})
