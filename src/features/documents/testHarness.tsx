// Shared set-up for the You panel tests. vi.mock calls stay in each test file.
import { vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { YouPanel } from './YouPanel'
import { resetFactDb } from '../../shared/factDb.memory.testutil'
import { setAccessCode } from '../../shared/aiService'
import { NoticeProvider, useNotice } from '../../shared/notice/NoticeContext'
import { PanelProvider, usePanels } from '../../shared/panels/PanelContext'
import { LiveMessage } from '../../shared/pdf-ui'
import { WithEscape } from '../../shared/escape/testUtils'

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

/** The You panel as PanelHost shows it, with stand-ins for the details slots, plus the live message. */
function Host({ step }: { step?: 'addPaper' }) {
  const { panel, show } = usePanels()
  const { notice, dismiss } = useNotice()
  useEffect(() => { show({ id: 'you', step }) }, [show, step])
  return (
    <>
      {panel?.id === 'you' && (
        <YouPanel step={panel.step} details={<p>Details slot</p>} privateNumbers={<p>Private numbers slot</p>} />
      )}
      <LiveMessage notice={notice} onDismiss={dismiss} />
    </>
  )
}

/** Open the You panel (at a step, if given). */
export async function openPanel(step?: 'addPaper') {
  const user = userEvent.setup()
  render(<WithEscape><NoticeProvider><PanelProvider><Host step={step} /></PanelProvider></NoticeProvider></WithEscape>)
  if (step) await screen.findByLabelText('Add a PDF or photo')
  else await screen.findByRole('heading', { name: 'Your details' })
  return user
}

/** Open the panel and add one PDF through "Add a paper". */
export async function openWithPdf(name?: string) {
  const user = await openPanel()
  await user.click(screen.getByRole('button', { name: 'Add a paper' }))
  await user.upload(await screen.findByLabelText('Add a PDF or photo'), pdfFile(name))
  await screen.findByRole('heading', { name: (name ?? 'Court order.pdf').replace(/\.pdf$/, '') })
  return user
}

/** The live message's words (status or alert). */
export const message = () => screen.getAllByRole('status').concat(screen.getAllByRole('alert')).map(r => r.textContent).join(' ')

/** The JSON body of the n-th fetch call. */
export const sentBody = (n = 0) => JSON.parse(String(fetchMock.mock.calls[n][1].body))
