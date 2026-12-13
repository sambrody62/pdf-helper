/** Why the Send panel is asking "your changes will be lost": she is opening another PDF, or closing this one. */
export type Leaving = 'open' | 'close'

/**
 * What the one edge panel shows, and what it should do there. Later stages add
 * `you`, `notes`, `welcome` and `fill` with their own steps.
 * `send` starts on its choices; `step: 'email'` shows the Gmail form, and
 * `step: 'unsaved'` asks about unsaved changes before `ask`.
 */
export type PanelRequest =
  | { id: 'pages' }
  | { id: 'sign'; targetBox?: string }
  | { id: 'help' }
  | { id: 'send'; step?: 'email' | 'unsaved'; ask?: Leaving }

export type PanelId = PanelRequest['id']
