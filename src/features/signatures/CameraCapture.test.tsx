import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CameraCapture } from './CameraCapture'
import { cameraErrorMessage } from '../../shared/camera/useCamera'
import { videoToSignature } from './canvasGlue'

afterEach(cleanup)

vi.mock('./canvasGlue', () => ({ drawPadToSignature: vi.fn(), videoToSignature: vi.fn() }))

const domError = (name: string) => Object.assign(new Error(name), { name })

function fakeCamera(getUserMedia: () => Promise<unknown>) {
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: vi.fn(getUserMedia) }, configurable: true })
}

function fakeStream() {
  const stop = vi.fn()
  return { stop, stream: { getTracks: () => [{ stop }] } }
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'mediaDevices')
})

describe('cameraErrorMessage', () => {
  it('has plain words for blocked, missing and busy cameras', () => {
    expect(cameraErrorMessage(domError('NotAllowedError'), 'draw your signature')).toMatch(/camera is blocked/i)
    expect(cameraErrorMessage(domError('NotFoundError'), 'draw your signature')).toMatch(/can't find a camera/i)
    expect(cameraErrorMessage(domError('NotReadableError'), 'draw your signature')).toMatch(/another app/i)
    expect(cameraErrorMessage(new Error('weird'), 'draw your signature')).toMatch(/didn't start/i)
  })
})

describe('CameraCapture', () => {
  it('says there is no camera when the browser has none', async () => {
    render(<CameraCapture onDone={vi.fn()} onBack={vi.fn()} />)
    expect(await screen.findByRole('alert')).toHaveTextContent(/can't find a camera/i)
  })

  it('says the camera is blocked, and can try again', async () => {
    fakeCamera(() => Promise.reject(domError('NotAllowedError')))
    const user = userEvent.setup()
    render(<CameraCapture onDone={vi.fn()} onBack={vi.fn()} />)
    expect(await screen.findByRole('alert')).toHaveTextContent(/camera is blocked/i)
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(2)
  })

  it('asks for the back camera, takes a picture, and keeps it', async () => {
    const { stream, stop } = fakeStream()
    fakeCamera(() => Promise.resolve(stream))
    vi.mocked(videoToSignature).mockReturnValue({ dataUrl: 'data:image/png;base64,CAM', aspect: 3 })
    const onDone = vi.fn()
    const user = userEvent.setup()
    const { unmount } = render(<CameraCapture onDone={onDone} onBack={vi.fn()} />)
    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith(
      expect.objectContaining({ video: expect.objectContaining({ facingMode: { ideal: 'environment' } }) }))
    await user.click(await screen.findByRole('button', { name: 'Take picture' }))
    expect(screen.getByRole('img', { name: 'Your signature' })).toHaveAttribute('src', 'data:image/png;base64,CAM')
    await user.click(screen.getByRole('button', { name: 'Keep it' }))
    expect(onDone).toHaveBeenCalledWith({ dataUrl: 'data:image/png;base64,CAM', aspect: 3 })
    unmount()
    expect(stop).toHaveBeenCalled()
  })

  it('"Take again" goes back to the camera', async () => {
    fakeCamera(() => Promise.resolve(fakeStream().stream))
    vi.mocked(videoToSignature).mockReturnValue({ dataUrl: 'data:image/png;base64,CAM', aspect: 3 })
    const user = userEvent.setup()
    render(<CameraCapture onDone={vi.fn()} onBack={vi.fn()} />)
    await user.click(await screen.findByRole('button', { name: 'Take picture' }))
    await user.click(screen.getByRole('button', { name: 'Take again' }))
    expect(screen.getByRole('button', { name: 'Take picture' })).toBeInTheDocument()
  })

  it('explains when no signature shows up in the picture', async () => {
    fakeCamera(() => Promise.resolve(fakeStream().stream))
    vi.mocked(videoToSignature).mockReturnValue(null)
    const user = userEvent.setup()
    render(<CameraCapture onDone={vi.fn()} onBack={vi.fn()} />)
    await user.click(await screen.findByRole('button', { name: 'Take picture' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/couldn't see a signature/i)
  })

  it('tells the person to fill the blue box with the paper', async () => {
    fakeCamera(() => Promise.resolve(fakeStream().stream))
    render(<CameraCapture onDone={vi.fn()} onBack={vi.fn()} />)
    expect(await screen.findByText(/paper fills the blue box/i)).toBeInTheDocument()
  })
})
