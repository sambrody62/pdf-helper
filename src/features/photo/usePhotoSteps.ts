import { useEffect, useRef, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import { usePanels } from '../../shared/panels/PanelContext'
import type { Quad } from './homography'
import { photoPdf, type PhotoPage } from './imagePdf'
import { fileToPhoto, straighten, type Photo } from './photoGlue'
import { guessCorners } from './straighten'

export type Step =
  | { kind: 'camera'; problem?: string }
  | { kind: 'busy'; words: string }
  | { kind: 'corners'; photo: Photo; quad: Quad }

const CANT_OPEN = "We can't open this picture. Please use a JPG or PNG picture, or take a picture with the camera."
const NO_PICTURE = "The camera picture didn't come through. Please press Take picture again."
const CANT_MAKE = "Something went wrong making the page. Please press Take picture to try again."

/** Let "Straightening the page…" show before the heavy work holds the screen. */
const letItShow = () => new Promise(done => setTimeout(done, 50))

/** The PDF's name: the picture's own name, or a plain one for the camera. */
const pdfName = (file?: File) => (file ? `${file.name.replace(/\.[^.]*$/, '')} (photo).pdf` : 'Paper form (photo).pdf')

/**
 * Camera or picked picture → corners she can fix → straightened pages → the open PDF.
 * Pages she keeps with "Add another page" wait here until "Use this".
 */
export function usePhotoSteps(file?: File) {
  const { dispatch } = useDoc()
  const { close } = usePanels()
  const pages = useRef<PhotoPage[]>([])
  const [step, setStep] = useState<Step>(file ? { kind: 'busy', words: 'Opening the picture…' } : { kind: 'camera' })

  const gotPhoto = (photo: Photo | null, problem = NO_PICTURE) =>
    setStep(photo ? { kind: 'corners', photo, quad: guessCorners(photo.img) } : { kind: 'camera', problem })

  const openPicture = async (picked: File) => {
    setStep({ kind: 'busy', words: 'Opening the picture…' })
    gotPhoto(await fileToPhoto(picked), CANT_OPEN)
  }

  useEffect(() => {
    if (!file) return
    let alive = true
    void fileToPhoto(file).then(photo => { if (alive) gotPhoto(photo, CANT_OPEN) })
    return () => { alive = false }
  }, [file]) // gotPhoto only sets state; the picture is read once per file.

  /** Straighten the page on screen and keep it; false (and a message) if that failed. */
  async function keep(): Promise<boolean> {
    if (step.kind !== 'corners') return false
    setStep({ kind: 'busy', words: 'Straightening the page…' })
    await letItShow()
    try {
      pages.current.push(await straighten(step.photo, step.quad))
      return true
    } catch {
      setStep({ kind: 'camera', problem: CANT_MAKE }) // The canvas could not draw or save the page.
      return false
    }
  }

  const addPage = async () => { if (await keep()) setStep({ kind: 'camera' }) }
  const finish = async () => {
    if (!(await keep())) return
    const bytes = await photoPdf(pages.current)
    dispatch({ type: 'open', name: pdfName(file), bytes, pageCount: pages.current.length })
    close(false)
  }
  const setQuad = (quad: Quad) => setStep(s => (s.kind === 'corners' ? { ...s, quad } : s))
  const retake = () => setStep({ kind: 'camera' })

  return { step, pageNumber: pages.current.length + 1, gotPhoto, openPicture, setQuad, addPage, finish, retake }
}
