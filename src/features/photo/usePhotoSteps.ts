import { useEffect, useRef, useState } from 'react'
import { useDoc } from '../../shared/DocContext'
import { usePanels } from '../../shared/panels/PanelContext'
import { orderCorners, pageLike } from './corners'
import type { Quad } from './homography'
import { photoPdf, type PhotoPage } from './imagePdf'
import { fileToPhoto, straighten, type Photo } from './photoGlue'
import { guessCorners } from './straighten'

export type Step =
  | { kind: 'camera' }
  /** Something went wrong before there was a photo; the camera starts only when she asks. */
  | { kind: 'problem'; problem: string }
  | { kind: 'busy'; words: string }
  /** `made`: this page already straightened (kept while the corners don't change). */
  | { kind: 'corners'; photo: Photo; quad: Quad; problem?: string; made?: PhotoPage }

const CANT_OPEN = "We can't open this picture. Please use a JPG or PNG picture, or take a picture with the camera."
const NO_PICTURE = "The camera picture didn't come through. Please press Take picture again."
const NOT_A_PAGE = "Those corners don't look like a page. Drag the dots to the paper's corners."
const CANT_MAKE = 'Something went wrong making the page. Try again.'
const NO_LINES = 'No lines found. Check the corners, or tap the paper to type.'
const OPENING = 'Opening the picture…'
const STRAIGHTENING = 'Straightening the page…'

/** Let "Straightening the page…" show before the heavy work holds the screen. */
const letItShow = () => new Promise(done => setTimeout(done, 50))

/** The PDF's name: the picture's own name, or a plain one for the camera. */
const pdfName = (name?: string) => (name ? `${name.replace(/\.[^.]*$/, '')} (photo).pdf` : 'Paper form (photo).pdf')

/** False once the panel is gone (Escape, another panel): nothing it was doing may open a PDF after that. */
function useAlive() {
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  return alive
}

/** Read a picked picture into the corners step, or say it can't be read. */
function usePicture(setStep: (s: Step) => void, alive: { current: boolean }) {
  const name = useRef<string | undefined>(undefined)
  const gotPhoto = (photo: Photo | null, problem = NO_PICTURE) =>
    setStep(photo ? { kind: 'corners', photo, quad: guessCorners(photo.img) } : { kind: 'problem', problem })
  const openPicture = async (picked: File) => {
    name.current ??= picked.name
    setStep({ kind: 'busy', words: OPENING })
    const photo = await fileToPhoto(picked)
    if (alive.current) gotPhoto(photo, CANT_OPEN)
  }
  return { name, gotPhoto, openPicture }
}

/**
 * Camera or picked picture → corners she can fix → straightened pages → the open PDF. Pages she keeps with
 * "Add another page" wait here until "Use this". `askFirst` asks about unsaved changes before opening.
 */
export function usePhotoSteps(file: File | undefined, askFirst: (go: () => void) => void) {
  const { dispatch } = useDoc()
  const { close } = usePanels()
  const alive = useAlive()
  const pages = useRef<PhotoPage[]>([])
  const [step, setStep] = useState<Step>(file ? { kind: 'busy', words: OPENING } : { kind: 'camera' })
  const { name, gotPhoto, openPicture } = usePicture(setStep, alive)

  // The picture is read once per file (the latest openPicture, without re-reading when it changes).
  const read = useRef(openPicture)
  read.current = openPicture
  useEffect(() => { if (file) void read.current(file) }, [file])

  /** This page straightened and checked, or null (with the reason on screen) when it can't be used yet. */
  async function make(): Promise<PhotoPage | null> {
    if (step.kind !== 'corners') return null
    const quad = orderCorners(step.quad)
    const { width: w, height: h } = step.photo.img
    if (!pageLike(quad, w, h)) { setStep({ ...step, quad, problem: NOT_A_PAGE }); return null }
    if (step.made) return step.made
    setStep({ kind: 'busy', words: STRAIGHTENING })
    await letItShow()
    const made = await straighten(step.photo, quad).catch(() => null) // The canvas could not draw or save the page.
    if (!alive.current) return null
    if (!made) { setStep({ ...step, quad, problem: CANT_MAKE }); return null }
    if (made.lines.length) return made
    setStep({ ...step, quad, problem: NO_LINES, made })
    return null
  }

  const addPage = async () => {
    const made = await make()
    if (made && alive.current) { pages.current.push(made); setStep({ kind: 'camera' }) }
  }
  const finish = async () => {
    const made = await make()
    if (!made || step.kind !== 'corners') return
    const all = [...pages.current, made]
    const bytes = await photoPdf(all).catch(() => null) // pdf-lib could not read the page's JPEG.
    if (!alive.current) return
    if (!bytes) return setStep({ ...step, problem: CANT_MAKE })
    askFirst(() => {
      dispatch({ type: 'open', name: pdfName(file?.name ?? name.current), bytes, pageCount: all.length })
      close(false)
    })
  }
  const setQuad = (quad: Quad) => setStep(s => (s.kind === 'corners' ? { kind: 'corners', photo: s.photo, quad } : s))
  const retake = () => setStep({ kind: 'camera' })

  return { step, kept: pages.current.length, gotPhoto, openPicture, setQuad, addPage, finish, retake }
}
