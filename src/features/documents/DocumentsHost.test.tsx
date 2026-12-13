import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithEscape } from '../../shared/escape/testUtils'
import { resetAll } from './testHarness'
import { DocumentsHost } from './index'

vi.mock('../../shared/factDb', () => import('../../shared/factDb.memory.testutil'))
vi.mock('../../shared/paperInput', () => ({ readDocumentInput: vi.fn() }))

beforeEach(resetAll)
afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.unstubAllGlobals() })

describe('DocumentsHost', () => {
  it('shows My documents at once, without its button, and Escape closes it', async () => {
    const onClose = vi.fn()
    renderWithEscape(<DocumentsHost onClose={onClose} />)
    expect(await screen.findByRole('dialog', { name: 'My documents' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'My documents' })).not.toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
