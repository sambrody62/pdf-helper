/** Why the Send panel is asking "your changes will be lost": she is opening another PDF, or closing this one. */
export type Leaving = 'open' | 'close'

/**
 * What the one edge panel shows, and what it should do there. A later stage adds `fill`.
 * `send` starts on its choices; `step: 'email'` shows the Gmail form, and
 * `step: 'unsaved'` asks about unsaved changes before `ask`.
 * `you` starts on her details and papers; `step: 'addPaper'` opens the add-paper step.
 */
export type PanelRequest =
  | { id: 'pages' }
  | { id: 'sign'; targetBox?: string }
  | { id: 'help' }
  | { id: 'send'; step?: 'email' | 'unsaved'; ask?: Leaving }
  | { id: 'you'; step?: 'addPaper' }
  | { id: 'notes' }
  | { id: 'welcome' }

export type PanelId = PanelRequest['id']
