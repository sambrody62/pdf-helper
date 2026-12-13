import { vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Dispatch } from 'react'
import { DocProvider, useDoc } from '../shared/DocContext'
import type { DocAction } from '../shared/docReducer'
import type { DocState } from '../shared/types'
import { installFakeObserver, installFakeResizeObserver } from '../features/viewer/testHarness'
import { EscapeRoot } from './EscapeRoot'
import { NoticeProvider } from '../shared/notice/NoticeContext'
import { PanelProvider } from '../shared/panels/PanelContext'
import { FillProvider } from '../features/ai'
import { ZoomProvider } from '../shared/ZoomContext'
import { Workspace } from './Workspace'

/** A text box on the form, as pdf.js lists it: `rect` in PDF points from the bottom left. */
export const textWidget = (fieldName: string, rect: number[]) =>
  ({ subtype: 'Widget', fieldName, fieldType: 'Tx', rect, alternativeText: fieldName })

// vi.mock('../shared/pdfjs', ...) stays in each test file; it hands out this fake.
export function fakeFormPdf(numPages = 1, widgets: object[] = []) {
  return {
    numPages,
    getPage: vi.fn(async () => ({
      getViewport: ({ scale }: { scale: number }) => ({
        width: 612 * scale, height: 792 * scale, convertToViewportPoint: (x: number, y: number) => [x * scale, (792 - y) * scale],
      }),
      getAnnotations: async () => widgets,
      getTextContent: async () => ({ items: [] }),
      getOperatorList: async () => ({ fnArray: [], argsArray: [] }),
    })),
  }
}

export const pdfFile = (name = 'w9.pdf') => new File(['%PDF-1.7\n'], name, { type: 'application/pdf' })

export const live: { state: DocState | null; dispatch: Dispatch<DocAction> | null } = { state: null, dispatch: null }

function Probe() {
  const { state, dispatch } = useDoc()
  live.state = state
  live.dispatch = dispatch
  return null
}

/** Fires every ResizeObserver the workspace set up (jsdom never resizes anything). */
export const resizer = { resize: () => {} }

/** The workspace as the app mounts it, plus a probe on the document state. Welcome is already seen unless `welcomed` is false. */
export function renderWorkspace({ welcomed = true } = {}) {
  if (welcomed) localStorage.setItem('ph-welcomed', '1')
  installFakeObserver()
  resizer.resize = installFakeResizeObserver().resize
  return render(<DocProvider><EscapeRoot><NoticeProvider><PanelProvider><FillProvider><ZoomProvider><Workspace /></ZoomProvider></FillProvider></PanelProvider></NoticeProvider></EscapeRoot><Probe /></DocProvider>)
}

/** Open a PDF from the start screen and wait for the frame. */
export async function openFromStart(name = 'w9.pdf') {
  const user = userEvent.setup()
  renderWorkspace()
  await user.upload(screen.getByLabelText(/choose a pdf/i), pdfFile(name))
  await screen.findByRole('group', { name: 'Document actions' })
  return user
}

/** Make an unsaved change, as typing in a box would. */
export const change = (value = 'Jane') => act(() => live.dispatch!({ type: 'setField', name: 'Name', value }))

export async function pickFromMenu(user: ReturnType<typeof userEvent.setup>, item: string) {
  await user.click(screen.getByRole('button', { name: 'More' }))
  await user.click(screen.getByRole('menuitem', { name: item }))
}
