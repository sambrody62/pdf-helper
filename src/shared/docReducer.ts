import type { DocState, FieldValues, OpenDoc, Overlay, PageRef, Rotation, Tool } from './types'
import { newId } from './ids'

export type DocAction =
  | { type: 'open'; name: string; bytes: Uint8Array; pageCount: number }
  | { type: 'close' }
  | { type: 'setTool'; tool: Tool }
  | { type: 'setField'; name: string; value: string | boolean }
  | { type: 'setFields'; values: FieldValues }
  | { type: 'addOverlay'; overlay: Overlay }
  | { type: 'updateOverlay'; id: string; patch: Partial<Overlay> }
  | { type: 'removeOverlay'; id: string }
  | { type: 'selectOverlay'; id: string | null }
  | { type: 'deletePage'; pageId: string }
  | { type: 'movePage'; pageId: string; to: number }
  | { type: 'rotatePage'; pageId: string }
  /** The file was saved: nothing is lost if she leaves now. */
  | { type: 'markSaved' }

export const initialState: DocState = { doc: null, tool: { kind: 'select' }, selectedOverlayId: null, dirty: false }

function openState(name: string, bytes: Uint8Array, pageCount: number): DocState {
  const pages: PageRef[] = Array.from({ length: pageCount }, (_, source) => ({
    id: newId(), source, rotation: 0,
  }))
  return { ...initialState, doc: { name, bytes, pages, overlays: [], fields: {} } }
}

function movePage(pages: PageRef[], pageId: string, to: number): PageRef[] {
  const from = pages.findIndex(p => p.id === pageId)
  if (from < 0) return pages
  const next = pages.filter(p => p.id !== pageId)
  next.splice(Math.max(0, Math.min(to, next.length)), 0, pages[from])
  return next
}

const nextRotation = (r: Rotation): Rotation => ((r + 90) % 360) as Rotation

type EditAction = Exclude<DocAction, { type: 'open' | 'close' | 'setTool' | 'selectOverlay' | 'markSaved' | 'addOverlay' | 'removeOverlay' }>

/** The document after an edit that changes nothing but the document itself. */
function editDoc(doc: OpenDoc, action: EditAction): OpenDoc {
  switch (action.type) {
    case 'setField':
      return { ...doc, fields: { ...doc.fields, [action.name]: action.value } }
    case 'setFields':
      return { ...doc, fields: { ...doc.fields, ...action.values } }
    case 'updateOverlay':
      return { ...doc, overlays: doc.overlays.map(o => (o.id === action.id ? ({ ...o, ...action.patch } as Overlay) : o)) }
    case 'deletePage':
      if (doc.pages.length <= 1) return doc
      return { ...doc, pages: doc.pages.filter(p => p.id !== action.pageId), overlays: doc.overlays.filter(o => o.pageId !== action.pageId) }
    case 'movePage':
      return { ...doc, pages: movePage(doc.pages, action.pageId, action.to) }
    case 'rotatePage':
      return { ...doc, pages: doc.pages.map(p => (p.id === action.pageId ? { ...p, rotation: nextRotation(p.rotation) } : p)) }
  }
}

export function docReducer(state: DocState, action: DocAction): DocState {
  if (action.type === 'open') return openState(action.name, action.bytes, action.pageCount)
  if (action.type === 'close') return initialState
  if (action.type === 'setTool') return { ...state, tool: action.tool }
  const doc = state.doc
  if (!doc) return state
  switch (action.type) {
    case 'selectOverlay':
      return { ...state, selectedOverlayId: action.id }
    case 'markSaved':
      return { ...state, dirty: false }
    case 'addOverlay':
      return { ...state, dirty: true, doc: { ...doc, overlays: [...doc.overlays, action.overlay] }, selectedOverlayId: action.overlay.id }
    case 'removeOverlay': {
      const selectedOverlayId = state.selectedOverlayId === action.id ? null : state.selectedOverlayId
      return { ...state, dirty: true, doc: { ...doc, overlays: doc.overlays.filter(o => o.id !== action.id) }, selectedOverlayId }
    }
    default: {
      const next = editDoc(doc, action)
      return next === doc ? state : { ...state, dirty: true, doc: next }
    }
  }
}
