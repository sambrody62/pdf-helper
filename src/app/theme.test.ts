/// <reference types="node" />
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'

// Vitest blanks CSS imports (even ?raw), so read the file itself.
const css = readFileSync(`${process.cwd()}/src/index.css`, 'utf8')

/** The declarations inside the first rule whose selector is exactly `selector`. */
function block(selector: string): string | null {
  const at = css.search(new RegExp(`(^|\\n|\\})\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{`))
  if (at < 0) return null
  const open = css.indexOf('{', at)
  return css.slice(open + 1, css.indexOf('}', open))
}

describe('old colour names inside the new theme', () => {
  it('declares the old tokens as aliases of the kit tokens under .ph-theme', () => {
    const theme = block('.ph-theme')
    expect(theme).not.toBeNull()
    for (const [old, kit] of [['--accent', '--ph-blue'], ['--border', '--ph-border'], ['--text', '--ph-ink'], ['--danger', '--ph-danger']]) {
      expect(theme).toMatch(new RegExp(`${old}:\\s*var\\(${kit}\\)`))
    }
  })

  it('never puts them on :root, where the kit tokens do not exist', () => {
    expect(block(':root') ?? '').not.toMatch(/--accent|--border|--text/)
  })

  it('keeps the old button look off the kit buttons, and the old toolbar is gone', () => {
    expect(css).toMatch(/button:not\(\.ph-button\)\s*\{/)
    expect(css).not.toMatch(/(^|\n)button\s*\{/)
    expect(css).not.toMatch(/\.toolbar\b/)
  })
})

describe('focus rings (the kit)', () => {
  const kit = readFileSync(`${process.cwd()}/src/shared/pdf-ui/theme.css`, 'utf8')

  it('show only for the keyboard: the kit ring on :focus-visible, none on a mouse or script focus', () => {
    expect(kit).toMatch(/\.ph-theme :focus-visible\s*\{\s*outline: 2px solid var\(--ph-focus\); outline-offset: 3px;\s*\}/)
    expect(kit).toMatch(/\.ph-theme :focus:not\(:focus-visible\)\s*\{\s*outline: none;?\s*\}/)
  })

  it('never box a heading, panel or line that only takes focus as a landing spot', () => {
    expect(kit).toMatch(/\.ph-theme \[tabindex="-1"\]:not\(button, input, select, textarea, a\):focus\s*\{\s*outline: none;?\s*\}/)
  })
})
