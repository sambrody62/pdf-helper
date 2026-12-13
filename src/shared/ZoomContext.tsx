import { createContext, useContext, useMemo, useRef, useState, type Dispatch, type ReactNode, type RefObject, type SetStateAction } from 'react'

export interface ZoomState {
  /** How big the pages are drawn: 1 is the PDF's own size. */
  zoom: number
  setZoom: Dispatch<SetStateAction<number>>
  /** True while a size picked by hand (or a question's zoom) holds: the paper is not refitted when the desk resizes. */
  manualZoom: RefObject<boolean>
}

const Ctx = createContext<ZoomState | null>(null)

/** The page size, above the page list, so a question can zoom the paper to its box on a phone. */
export function ZoomProvider({ children }: { children: ReactNode }) {
  const [zoom, setZoom] = useState(1)
  const manualZoom = useRef(false)
  const value = useMemo(() => ({ zoom, setZoom, manualZoom }), [zoom])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/** The page size. Throws outside `ZoomProvider`, which `App` mounts. */
export function useZoomState(): ZoomState {
  const zoom = useContext(Ctx)
  if (!zoom) throw new Error('useZoomState needs a ZoomProvider')
  return zoom
}
