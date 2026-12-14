import { useRef, type ChangeEvent } from 'react'
import { Button } from '../../shared/pdf-ui'

/** "Choose a picture": her own picture of the paper instead of the camera. */
export function PictureButton({ onPicture }: { onPicture: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const picked = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) onPicture(file)
  }
  return (
    <>
      <Button icon="folder" onClick={() => input.current?.click()}>Choose a picture</Button>
      <input ref={input} type="file" accept="image/*" aria-label="Choose a picture of the paper" hidden onChange={picked} />
    </>
  )
}
