import { describe, it, expect, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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

  it('a second click turns the tool off', async () => {
    const { current } = renderWithDoc(<FillTools />)
    const button = screen.getByRole('button', { name: 'Checkmark' })
    await userEvent.click(button)
    await userEvent.click(button)
    expect(current().tool).toEqual({ kind: 'select' })
  })
})
