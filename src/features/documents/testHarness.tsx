// Shared set-up for the "My documents" tests. vi.mock calls stay in each test file.
import { vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DocumentsButton } from './DocumentsButton'
import { resetFactDb } from '../../shared/factDb.memory.testutil'
import { setAccessCode } from '../../shared/aiService'

export const fetchMock = vi.fn()

export const reply = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }))

export function resetAll() {
  resetFactDb()
  localStorage.clear()
  fetchMock.mockReset()
  vi.stubEnv('VITE_AI_SERVICE_URL', 'https://ai.example.com')
  vi.stubGlobal('fetch', fetchMock)
  setAccessCode('good-code')
}

export const pdfFile = (name = 'Court order.pdf') => new File(['%PDF-1.7'], name, { type: 'application/pdf' })

/** Open the "My documents" window. */
export async function openPanel() {
  const user = userEvent.setup()
  render(<DocumentsButton />)
  await user.click(screen.getByRole('button', { name: 'My documents' }))
  await screen.findByRole('dialog', { name: 'My documents' })
  return user
}

/** Open the window and add one PDF. */
export async function openWithPdf(name?: string) {
  const user = await openPanel()
  await user.upload(screen.getByLabelText('Add a PDF or photo'), pdfFile(name))
  await screen.findByRole('heading', { name: (name ?? 'Court order.pdf').replace(/\.pdf$/, '') })
  return user
}

/** The JSON body of the n-th fetch call. */
export const sentBody = (n = 0) => JSON.parse(String(fetchMock.mock.calls[n][1].body))
