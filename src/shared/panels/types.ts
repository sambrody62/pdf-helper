/**
 * What the one edge panel shows, and what it should do there. Later stages add
 * `send`, `you`, `notes`, `welcome` and `fill` with their own steps.
 */
export type PanelRequest =
  | { id: 'pages' }
  | { id: 'sign'; targetBox?: string }
  | { id: 'help' }

export type PanelId = PanelRequest['id']
