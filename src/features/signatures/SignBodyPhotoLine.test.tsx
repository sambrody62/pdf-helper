import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderSignBody, signSeen } from './signBody.testutil'
import { resetMemoryDb } from './memoryDb.testutil'

afterEach(cleanup)
beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null) })

const LINE = { x: 0.2, y: 0.6, w: 0.4, h: 0.0164 }
vi.mock('../../shared/pdfjs', () => ({ loadPdf: () => ({ promise: new Promise(() => {}), destroy: () => {} }) }))
vi.mock('./signatureDb', () => import('./memoryDb.testutil'))
vi.mock('../../shared/useFormFields', () => ({
  useFormFields: () => [{ name: 'blank:p0:3@2000,6000,4000,164', label: 'Blank 3 on page 1', type: 'text', source: 0, box: LINE, photo: true }],
  useSignLines: () => [],
}))

describe('Sign aimed at a line found in a photo', () => {
  it('puts the picked signature on that line', async () => {
    resetMemoryDb([{ id: 's1', name: 'Full name', dataUrl: 'data:image/png;base64,AAA', aspect: 3, created: '2026-01-01T00:00:00.000Z' }])
    const user = userEvent.setup()
    renderSignBody('blank:p0:3@2000,6000,4000,164')
    await user.click(await screen.findByRole('button', { name: 'Full name' }))
    await waitFor(() => expect(signSeen.doc?.overlays).toHaveLength(1))
    const { box } = signSeen.doc!.overlays[0]
    expect(box.x).toBeGreaterThanOrEqual(LINE.x)
    expect(box.x + box.w).toBeLessThanOrEqual(LINE.x + LINE.w)
    expect(box.y + box.h).toBeGreaterThan(LINE.y)
    expect(box.y + box.h).toBeLessThan(LINE.y + LINE.h + 0.02)
  })
})
