import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { cameraErrorMessage } from './useCamera'
import { CameraView } from './CameraView'

afterEach(cleanup)

const domError = (name: string) => Object.assign(new Error(name), { name })

describe('cameraErrorMessage', () => {
  it('ends with the other way she can go', () => {
    expect(cameraErrorMessage(domError('NotFoundError'), 'pick a picture')).toBe("We can't find a camera. You can pick a picture instead.")
    expect(cameraErrorMessage(new Error('x'), 'pick a picture')).toBe("The camera didn't start. Press Try again, or pick a picture instead.")
  })

  it('has the same words for a blocked or busy camera whatever the other way is', () => {
    expect(cameraErrorMessage(domError('NotAllowedError'), 'a')).toMatch(/camera is blocked/i)
    expect(cameraErrorMessage(domError('NotReadableError'), 'a')).toMatch(/another app/i)
  })
})

function Viewer() {
  const ref = useRef<HTMLVideoElement | null>(null)
  return <CameraView stream={null} videoRef={ref} guide={{ left: '10%', top: '5%', width: '80%', height: '90%' }} />
}

describe('CameraView', () => {
  it('shows the camera with a guide box over it', () => {
    const { container } = render(<Viewer />)
    expect(screen.getByLabelText('Camera')).toBeInTheDocument()
    expect(container.querySelector('.cam-guide')).toHaveStyle({ left: '10%', height: '90%' })
  })
})
