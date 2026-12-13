import { useEffect, useRef, type Dispatch, type ReactNode } from 'react'
import { vi } from 'vitest'
import { useDoc } from '../../shared/DocContext'
import { ZoomProvider } from '../../shared/ZoomContext'
import type { DocAction } from '../../shared/docReducer'
import type { DocState } from '../../shared/types'
import { PageList } from './PageList'
import type { RenderLayers } from './PageView'
import type { BlankTap } from './usePageClick'

/** `PageList` inside a desk: the one scroll box the pages sit in, as in the app. */
export function Desk({ renderLayers, onBlankTap }: { renderLayers: RenderLayers; onBlankTap?: (tap: BlankTap) => void }) {
  const desk = useRef<HTMLElement>(null)
  return <ZoomProvider><main ref={desk}><PageList scrollRoot={desk} renderLayers={renderLayers} onBlankTap={onBlankTap} /></main></ZoomProvider>
}

/** A fake pdf.js document whose pages are all `w` × `h` at scale 1. */
export function fakePdf(numPages: number, w = 600, h = 800) {
  return {
    numPages,
    getPage: vi.fn(async () => ({
      getViewport: ({ scale }: { scale: number }) => ({ width: w * scale, height: h * scale }),
    })),
  }
}

type Entry = { isIntersecting: boolean; target: Element }

/** Fake IntersectionObserver; call `show(el)` to report an element on screen to every observer watching it. */
export function installFakeObserver() {
  const watched = new Map<Element, Set<(e: Entry[]) => void>>()
  const roots: (Element | Document | null | undefined)[] = []
  class FakeIO {
    private cb: (e: Entry[]) => void
    constructor(cb: (e: Entry[]) => void, opts?: IntersectionObserverInit) {
      this.cb = cb
      roots.push(opts?.root)
    }
    observe(el: Element) { watched.set(el, (watched.get(el) ?? new Set()).add(this.cb)) }
    unobserve(el: Element) { watched.get(el)?.delete(this.cb) }
    disconnect() { for (const cbs of watched.values()) cbs.delete(this.cb) }
  }
  vi.stubGlobal('IntersectionObserver', FakeIO)
  return {
    roots,
    show(el: Element, on = true) { for (const cb of watched.get(el) ?? []) cb([{ isIntersecting: on, target: el }]) },
    /** React sets watchers up just after drawing the page boxes; tests wait for this. */
    isWatched(el: Element) { return (watched.get(el)?.size ?? 0) > 0 },
  }
}

/** Fake ResizeObserver; call `resize()` to report that every watched box changed size. */
export function installFakeResizeObserver() {
  const callbacks = new Set<() => void>()
  class FakeRO {
    private cb: () => void
    constructor(cb: () => void) { this.cb = cb }
    observe() { callbacks.add(this.cb) }
    unobserve() { callbacks.delete(this.cb) }
    disconnect() { callbacks.delete(this.cb) }
  }
  vi.stubGlobal('ResizeObserver', FakeRO)
  return { resize() { for (const cb of callbacks) cb() } }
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
