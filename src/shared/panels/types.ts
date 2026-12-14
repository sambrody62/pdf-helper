/** Why the Send panel is asking "your changes will be lost": she is opening another PDF, taking a picture of a paper, or closing this one. */
export type Leaving = 'open' | 'photo' | 'close'

/**
 * What the one edge panel shows, and what it should do there.
 * `fill` shows Fill's questions and answers to check; `step: 'code'` asks for the AI access code.
 * `send` starts on its choices; `step: 'email'` shows the Gmail form, and
 * `step: 'unsaved'` asks about unsaved changes before `ask`.
 * `you` starts on her details and papers; `step: 'addPaper'` opens the add-paper step.
 * `photo` turns a photo of a paper into the open PDF: from the camera, or from `file` (a picked picture).
 * `read` asks whether the AI may read the open PDF's photo pages, then reads them.
 */
export type PanelRequest =
  | { id: 'pages' }
  | { id: 'sign'; targetBox?: string }
  | { id: 'help' }
  | { id: 'send'; step?: 'email' | 'unsaved'; ask?: Leaving }
  | { id: 'you'; step?: 'addPaper' }
  | { id: 'notes' }
  | { id: 'welcome' }
  | { id: 'fill'; step?: 'code' }
  | { id: 'photo'; file?: File }
  | { id: 'read' }

export type PanelId = PanelRequest['id']
