import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(`${process.cwd()}/src/features/signatures/signatures.css`, 'utf8')
const wide = /@media \(min-width: 1100px\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? ''

describe('the wide (camera) Sign panel beside the paper', () => {
  it('is capped so Fill, Sign and Send fit beside it', () => {
    expect(wide).toMatch(/--sig-wide: min\(720px, calc\(100vw - \d+px\)\)/)
    expect(wide).toMatch(/\.ph-edge-panel:has\(\.sig-body-wide\) \{ width: var\(--sig-wide\); \}/)
  })

  it('moves the dock to the left of it, and the paper makes room', () => {
    expect(wide).toMatch(/:has\(\.sig-body-wide\) \.ph-controls \{[^}]*inset-inline-end: calc\(var\(--sig-wide\) \+ 26px\)/)
    expect(wide).toMatch(/:has\(\.sig-body-wide\) \.ph-stage \{ padding-right: calc\(var\(--sig-wide\) \+ 26px\); \}/)
  })

  it('the typed-name choices always stack in one column', () => {
    expect(css).toMatch(/\.sig-styles \{ display: grid; grid-template-columns: 1fr;/)
  })
})
