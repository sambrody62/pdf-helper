import { vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DocProvider, useDoc } from '../../shared/DocContext'
import { PanelProvider, usePanels } from '../../shared/panels/PanelContext'
import { PhotoPanel } from './PhotoPanel'

export const W = 400, H = 300
export const photo = { img: { data: new Uint8ClampedArray(W * H * 4).fill(80), width: W, height: H }, url: 'data:image/jpeg;base64,PHOTO' }
export const aLine = { x1: 0.1, x2: 0.5, y: 0.5, room: 0.03 }

function Probe({ file }: { file?: File }) {
  const { state } = useDoc()
  const { panel, show } = usePanels()
  return (
    <>
      <p>{state.doc ? `open: ${state.doc.name} (${state.doc.pages.length})` : 'nothing open'}</p>
      <p>{panel ? `panel: ${panel.id}` : 'no panel'}</p>
      <button type="button" onClick={() => show({ id: 'photo', file })}>start</button>
      <button type="button" onClick={() => show({ id: 'help' })}>other panel</button>
    </>
  )
}

/** Stands in for PanelHost; `askFirst` stands in for the unsaved-changes question (default: go straight on). */
function Host({ askFirst }: { askFirst?: (go: () => void) => void }) {
  const { panel } = usePanels()
  return panel?.id === 'photo' ? <PhotoPanel file={panel.file} askFirst={askFirst ?? (go => go())} /> : null
}

export function fakeCamera() {
  const stream = { getTracks: () => [{ stop: vi.fn() }] }
  const getUserMedia = vi.fn(async () => stream)
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true })
  return getUserMedia
}

/** The panel opened from the camera, or with a picked `file`. */
export async function setup({ file, askFirst }: { file?: File; askFirst?: (go: () => void) => void } = {}) {
  const user = userEvent.setup()
  render(<DocProvider><PanelProvider><Probe file={file} /><Host askFirst={askFirst} /></PanelProvider></DocProvider>)
  await user.click(screen.getByRole('button', { name: 'start' }))
  return user
}
