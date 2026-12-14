import { useCallback, useEffect, useRef, useState } from 'react'
import { AiServiceError, readPage } from '../../../shared/aiService'
import { useDoc } from '../../../shared/DocContext'
import { useNotice } from '../../../shared/notice/NoticeContext'
import { usePanels } from '../../../shared/panels/PanelContext'
import { pageReadFrom, readRequestLines } from '../../../shared/photoRead'
import { readPicturesChoice, setReadPicturesChoice } from '../../../shared/photoReadChoice'
import { pagesToRead } from './photoPages'
import { pictureToSend } from './readGlue'

export type ReadStep =
  | { kind: 'ask' }
  | { kind: 'reading'; page: number; of: number }
  | { kind: 'code' }
  | { kind: 'problem'; problem: string }

const DONE = 'The picture is read. Press Fill to fill it in.'
const CANT_SEND = "We couldn't get the picture ready to send. Try again."

/** Every photo page not read yet goes to the AI, one at a time; each reading is kept as soon as it comes. */
function useReader(setStep: (s: ReadStep) => void) {
  const { state, dispatch } = useDoc()
  const { close } = usePanels()
  const { say } = useNotice()
  const live = useRef(state.doc)
  live.current = state.doc
  const stop = useRef<AbortController | null>(null)
  useEffect(() => () => stop.current?.abort(), [])

  return useCallback(async () => {
    const doc = live.current
    if (!doc) return
    stop.current?.abort()
    const ctrl = (stop.current = new AbortController())
    try {
      const pages = await pagesToRead(doc.bytes, doc.photoRead, doc.pages.map(p => p.source))
      for (const [i, p] of pages.entries()) {
        if (ctrl.signal.aborted) return
        setStep({ kind: 'reading', page: i + 1, of: pages.length })
        const lines = readRequestLines(p.lines)
        const image = await pictureToSend(p.jpeg, lines)
        const reply = await readPage({ image, lines }, { signal: ctrl.signal })
        dispatch({ type: 'photoRead', file: doc.bytes, source: p.source, read: pageReadFrom(reply, p.lines.length) })
      }
      if (ctrl.signal.aborted) return
      close(false)
      say({ text: DONE, tone: 'success' })
    } catch (e) {
      if (ctrl.signal.aborted) return
      if (e instanceof AiServiceError && e.code === 'code') return setStep({ kind: 'code' })
      // Anything else: the PDF or the picture could not be read on this device.
      setStep({ kind: 'problem', problem: e instanceof AiServiceError ? e.message : CANT_SEND })
    }
  }, [dispatch, close, say, setStep])
}

/**
 * Sending the open PDF's photo pages to the AI to read: asks once (her answer is kept), reads at once after
 * a yes, asks for the access code when needed, and says plainly when it can't.
 */
export function useReadPicture() {
  const [step, setStep] = useState<ReadStep>(() => (readPicturesChoice() === 'yes' ? { kind: 'reading', page: 1, of: 1 } : { kind: 'ask' }))
  const read = useReader(setStep)
  const { close } = usePanels()
  const started = useRef(false)
  useEffect(() => {
    if (started.current || step.kind !== 'reading') return
    started.current = true
    void read()
  }, [step.kind, read])

  const yes = () => { setReadPicturesChoice('yes'); started.current = true; void read() }
  const notNow = () => { setReadPicturesChoice('no'); close() }
  return { step, yes, notNow, again: () => void read(), cancel: () => close() }
}
