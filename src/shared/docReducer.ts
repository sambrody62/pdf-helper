import type { AskedBox, DocState, FieldValues, OpenDoc, Overlay, PageRef, Rotation, Tool } from './types'
import { newId } from './ids'
import { hasValue, statusDoc, typedValues, type StatusAction } from './docStatus'
import { beginFill, canUndoFill, recordFill, undoFill } from './fillUndo'
import type { PageRead } from './photoRead'

export { hasValue }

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
  /** `doc` was saved: nothing is lost if she leaves now, unless she changed it since. */
  | { type: 'markSaved'; doc: OpenDoc }
  /** The AI asked her about these boxes. Not a change to the file. */
  | { type: 'markAsked'; boxes: AskedBox[] }
  /** She will find these answers later. Not a change to the file. */
  | { type: 'markLater'; names: string[] }
  | { type: 'clearLater'; names: string[] }
  /** She pressed Fill: a new last Fill begins, and the one before can no longer be undone. */
  | { type: 'fillBegin'; id: string }
  /** Undo for the last Fill, if `id` is still the last Fill. */
  | { type: 'undoFill'; id: string }
  /** The PDF was emailed: the sent file holds the last Fill's answers, so it can no longer be undone. */
  | { type: 'markSent' }
  /** The AI read photo page `source` of `file`. Not her change: it goes into the next saved copy with her answers. */
  | { type: 'photoRead'; file: Uint8Array; source: number; read: PageRead }
  | StatusAction

export const initialState: DocState = { doc: null, tool: { kind: 'select' }, selectedOverlayId: null, dirty: false }

function openState(name: string, bytes: Uint8Array, pageCount: number): DocState {
  const pages: PageRef[] = Array.from({ length: pageCount }, (_, source) => ({
    id: newId(), source, rotation: 0,
  }))
  return { ...initialState, doc: { name, bytes, pages, overlays: [], fields: {}, askedFields: [], laterFields: [], status: {} } }
}

function movePage(pages: PageRef[], pageId: string, to: number): PageRef[] {
  const from = pages.findIndex(p => p.id === pageId)
  if (from < 0) return pages
  const next = pages.filter(p => p.id !== pageId)
  next.splice(Math.max(0, Math.min(to, next.length)), 0, pages[from])
  return next
}

const nextRotation = (r: Rotation): Rotation => ((r + 90) % 360) as Rotation

type MarkAction = Extract<DocAction, { type: 'markAsked' | 'markLater' | 'clearLater' }>
type EditAction = Exclude<DocAction, MarkAction | StatusAction | { type: 'open' | 'close' | 'setTool' | 'selectOverlay' | 'markSaved' | 'addOverlay' | 'removeOverlay' | 'fillBegin' | 'undoFill' | 'markSent' | 'photoRead' }>

/** The document with new marks on the boxes the AI asked about. */
function markDoc(doc: OpenDoc, action: MarkAction): OpenDoc {
  switch (action.type) {
    case 'markAsked': {
      const fresh = new Set(action.boxes.map(b => b.name))
      return { ...doc, askedFields: [...doc.askedFields.filter(b => !fresh.has(b.name)), ...action.boxes] }
    }
    case 'markLater':
      return { ...doc, laterFields: [...new Set([...doc.laterFields, ...action.names])] }
    case 'clearLater':
      return { ...doc, laterFields: doc.laterFields.filter(n => !action.names.includes(n)) }
  }
}

/** The document after an edit that changes nothing but the document itself. */
function editDoc(doc: OpenDoc, action: EditAction): OpenDoc {
  switch (action.type) {
    case 'setField':
      return typedValues(doc, { [action.name]: action.value })
    case 'setFields':
      return typedValues(doc, action.values)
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

/** The state after a status action; a Fill's own writes go in the last Fill's journal. */
function statusState(state: DocState, doc: OpenDoc, action: StatusAction): DocState {
  const next = statusDoc(doc, action)
  if (next.doc === doc) return state
  const lastFill = 'byFill' in action && action.byFill && state.lastFill ? recordFill(state.lastFill, doc, next.doc) : state.lastFill
  return { ...state, dirty: state.dirty || next.changed, doc: next.doc, lastFill }
}

function undoState(state: DocState, doc: OpenDoc, id: string): DocState {
  const last = state.lastFill
  if (!last || last.id !== id || !canUndoFill(last)) return state
  const next = undoFill(doc, last)
  const dirty = last.touched ? state.dirty || next.changed : last.dirty
  return { ...state, dirty, doc: next.doc, lastFill: undefined }
}

/** After the last Fill began, a change of hers (one that alone makes the file unsaved) is noted, so Undo keeps it unsaved. */
export function docReducer(state: DocState, action: DocAction): DocState {
  const next = reduce(state, action)
  const last = next.lastFill
  if (!last || last.touched || next === state || ('byFill' in action && action.byFill)) return next
  return reduce({ ...state, dirty: false }, action).dirty ? { ...next, lastFill: { ...last, touched: true } } : next
}

function reduce(state: DocState, action: DocAction): DocState {
  if (action.type === 'open') return openState(action.name, action.bytes, action.pageCount)
  if (action.type === 'close') return initialState
  if (action.type === 'setTool') return { ...state, tool: action.tool }
  const doc = state.doc
  if (!doc) return state
  switch (action.type) {
    case 'selectOverlay':
      return { ...state, selectedOverlayId: action.id }
    case 'markSaved':
      // Saved: the file now holds this Fill's answers, so it can no longer be undone.
      return { ...state, dirty: action.doc === doc ? false : state.dirty, lastFill: undefined }
    case 'markSent':
      return { ...state, lastFill: undefined }
    case 'photoRead':
      if (action.file !== doc.bytes) return state
      return { ...state, doc: { ...doc, photoRead: { ...doc.photoRead, [action.source]: action.read } } }
    case 'fillBegin':
      return { ...state, lastFill: beginFill(doc, action.id, state.dirty) }
    case 'undoFill':
      return undoState(state, doc, action.id)
    case 'markAsked':
    case 'markLater':
    case 'clearLater':
      return { ...state, doc: markDoc(doc, action) }
    case 'fillSure':
    case 'suggest':
    case 'accept':
    case 'dismiss':
      return statusState(state, doc, action)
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
