import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, screen, waitFor } from '@testing-library/react'

const loadPdf = vi.fn()
vi.mock('../shared/pdfjs', () => ({
  loadPdf: (b: Uint8Array) => loadPdf(b),
  renderPage: vi.fn(async () => ({ width: 612, height: 792 })),
  pageAspect: vi.fn(async () => 0.77),
}))
const reload = vi.fn()

import { appUpdate, createAppUpdate } from '../shared/appUpdate'
import { change, fakeFormPdf, openFromStart, pickFromMenu, renderWorkspace } from './testHarness'

beforeEach(() => {
  localStorage.clear()
  reload.mockReset()
  // A fresh gate with a fake reload each test: one that already reloaded stays done.
  Object.assign(appUpdate, createAppUpdate(() => reload()))
  loadPdf.mockImplementation(() => ({ promise: Promise.resolve(fakeFormPdf(1)), destroy: vi.fn() }))
})
afterEach(() => { cleanup() })

const READY = 'A new version of PDF Helper is ready.'

describe('a new version while a PDF is open', () => {
  it('reloads at once when no PDF is open', async () => {
    renderWorkspace()
    await waitFor(() => expect(appUpdate.isWaiting()).toBe(false))
    appUpdate.needReload()
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('does not reload; says a new version is ready, with Update now', async () => {
    await openFromStart()
    appUpdate.needReload()
    expect(await screen.findByText(READY)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Update now' })).toBeInTheDocument()
    expect(reload).not.toHaveBeenCalled()
  })

  it('Update now with nothing changed closes the PDF and reloads', async () => {
    const user = await openFromStart()
    appUpdate.needReload()
    await user.click(await screen.findByRole('button', { name: 'Update now' }))
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1))
  })

  it('Update now with unsaved changes asks first; Keep working keeps the PDF and does not reload', async () => {
    const user = await openFromStart()
    change()
    appUpdate.needReload()
    await user.click(await screen.findByRole('button', { name: 'Update now' }))
    expect(await screen.findByText('Close this PDF?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Keep working' }))
    expect(screen.getByRole('group', { name: 'Document actions' })).toBeInTheDocument()
    expect(reload).not.toHaveBeenCalled()
  })

  it('Close anyway after the question reloads', async () => {
    const user = await openFromStart()
    change()
    appUpdate.needReload()
    await user.click(await screen.findByRole('button', { name: 'Update now' }))
    await user.click(await screen.findByRole('button', { name: 'Close anyway' }))
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1))
  })

  it('if she ignores the message, closing the PDF later reloads', async () => {
    const user = await openFromStart()
    appUpdate.needReload()
    await screen.findByText(READY)
    await pickFromMenu(user, 'Close PDF')
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1))
  })
})
