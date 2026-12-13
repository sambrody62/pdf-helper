/// <reference types="node" />
import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'

// Vitest blanks CSS imports (even ?raw), so read the file itself.
const css = readFileSync(`${process.cwd()}/src/index.css`, 'utf8')

/** The declarations inside the first rule whose selector is exactly `selector`. */
function block(selector: string): string | null {
  const at = css.search(new RegExp(`(^|\\n|\\})\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{`))
  if (at < 0) return null
  const open = css.indexOf('{', at)
  return css.slice(open + 1, css.indexOf('}', open))
}

/** Every stylesheet in src, with its path. */
function allCss(dir = `${process.cwd()}/src`): [string, string][] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const path = `${dir}/${e.name}`
    if (e.isDirectory()) return allCss(path)
    return e.name.endsWith('.css') ? [[path, readFileSync(path, 'utf8')] as [string, string]] : []
  })
}

describe('one set of colour names: the kit tokens', () => {
  it('no stylesheet reads the old names (--accent, --text, --border…) any more', () => {
    const old = /var\(--(accent|accent-soft|text|muted|border|bg|canvas-bg|danger|radius)\)/
    expect(allCss().filter(([, text]) => old.test(text)).map(([path]) => path)).toEqual([])
  })

  it('declares no old names, keeps no old button look, and the old toolbar is gone', () => {
    expect(block('.ph-theme')).toBeNull()
    expect(block(':root') ?? '').not.toMatch(/--accent|--border|--text/)
    expect(css).not.toMatch(/(^|\n)button[\s:.{]/)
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
