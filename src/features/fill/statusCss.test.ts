import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'

const read = (path: string) => readFileSync(`${process.cwd()}/${path}`, 'utf8')

describe('tags and boxes on the paper (CSS)', () => {
  const status = read('src/features/fill/status.css')

  it('from 901 px wide, tags sit in the margin beside their row, never on the printed words', () => {
    expect(status).toMatch(/@media \(min-width: 901px\)\s*\{\s*\.ph-workspace:not\(\[data-panel\]\) \.page-layer \.fill-margin\s*\{[^}]*left: calc\(100% \+ 14px\)/)
  })

  it('every margin rule names the panel state, so a tag never sits half under a panel', () => {
    expect(status).not.toMatch(/^\s*\.page-layer \.fill-margin\s*\{[^}]*left: calc/m)
    expect(status).not.toMatch(/1240px|1241px/)
  })

  it('with a panel open from 1356 px, the paper moves to the left so tags keep a 200 px margin before the panel', () => {
    const wide = status.match(/@media \(min-width: 1356px\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? ''
    expect(wide).toMatch(/\.ph-workspace\[data-panel\] \.page-stack\s*\{\s*align-items: flex-start;?\s*\}/)
    expect(wide).toMatch(/\.ph-workspace\[data-panel\] \.page-layer \.fill-margin\s*\{[^}]*left: calc\(100% \+ 14px\)[^}]*max-width: 200px/)
  })

  it('narrower with a panel open, only the tag of the box she is in shows, so tags never cover printed words', () => {
    expect(status).toMatch(/@media \(max-width: 1355px\)\s*\{\s*\.ph-workspace\[data-panel\] \.page-layer \.fill-margin:not\(\[data-active\]\)\s*\{\s*display: none;?\s*\}/)
  })

  it('from 901 to 1240 px wide, the stage keeps 245 px on the right for the margin tags', () => {
    expect(read('src/shared/pdf-ui/frame.css')).toMatch(/@media \(min-width: 901px\) and \(max-width: 1240px\)\s*\{\s*\.ph-stage\s*\{\s*padding-right: 245px;?\s*\}/)
  })

  it('on phones, a live message pushes the open panel up instead of covering its content', () => {
    expect(read('src/shared/pdf-ui/message.css')).toMatch(/\.ph-workspace:has\(\.ph-message\) > \.ph-edge-panel\s*\{[^}]*bottom: 130px/)
  })

  it('the dock\'s Fill button keeps one width, so "Filling…" never shifts the dock', () => {
    expect(read('src/shared/pdf-ui/workspace.css')).toMatch(/\.ph-dock \.ph-button:first-child\s*\{[^}]*min-width:/)
  })

  it('boxes are see-through, with a light wash only on hover or focus', () => {
    const box = read('src/features/fill/fill.css').match(/\.fill-field \{[^}]*\}/)![0]
    expect(box).toMatch(/background: transparent/)
  })
})
