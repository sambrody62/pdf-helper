import { useEffect, type Dispatch, type ReactNode } from 'react'
import { vi } from 'vitest'
import { useDoc } from '../../shared/DocContext'
import type { DocAction } from '../../shared/docReducer'
import type { DocState } from '../../shared/types'

/** A fake pdf.js document whose pages are all `w` × `h` at scale 1. */
export function fakePdf(numPages: number, w = 600, h = 800) {
  return {
    numPages,
    getPage: vi.fn(async () => ({
      getViewport: ({ scale }: { scale: number }) => ({ width: w * scale, height: h * scale }),
    })),
  }
}

/** Fake IntersectionObserver; call `show(el)` to report an element on screen. */
export function installFakeObserver() {
  const watched = new Map<Element, (e: { isIntersecting: boolean; target: Element }[]) => void>()
  const roots: (Element | Document | null | undefined)[] = []
  class FakeIO {
    private cb: (e: { isIntersecting: boolean; target: Element }[]) => void
    constructor(cb: (e: { isIntersecting: boolean; target: Element }[]) => void, opts?: IntersectionObserverInit) {
      this.cb = cb
      roots.push(opts?.root)
    }
    observe(el: Element) { watched.set(el, this.cb) }
    unobserve(el: Element) { watched.delete(el) }
    disconnect() { /* each test starts fresh */ }
  }
  vi.stubGlobal('IntersectionObserver', FakeIO)
  return {
    roots,
    show(el: Element, on = true) { watched.get(el)?.([{ isIntersecting: on, target: el }]) },
    /** React sets watchers up just after drawing the page boxes; tests wait for this. */
    isWatched(el: Element) { return watched.has(el) },
  }
}

/** Opens a document on mount and hands the test the live state + dispatch. */
export function Opener({ pages, onState }: {
  pages: number
  onState: (s: DocState, d: Dispatch<DocAction>) => void
}): ReactNode {
  const { state, dispatch } = useDoc()
  useEffect(() => {
    dispatch({ type: 'open', name: 'a.pdf', bytes: new Uint8Array([37, 80, 68, 70]), pageCount: pages })
  }, [dispatch, pages])
  onState(state, dispatch)
  return null
}
