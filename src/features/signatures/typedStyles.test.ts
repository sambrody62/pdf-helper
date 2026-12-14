import { readdirSync, readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { STYLES, lastStyle, rememberStyle } from './typedStyles'

const root = process.cwd()
const fontDir = `${root}/src/features/signatures/fonts`

afterEach(() => { localStorage.clear(); vi.restoreAllMocks() })

describe('typed signature styles', () => {
  it('offers exactly three different handwriting fonts', () => {
    expect(STYLES).toHaveLength(3)
    expect(new Set(STYLES.map(s => s.family)).size).toBe(3)
    expect(new Set(STYLES.map(s => s.label)).size).toBe(3)
  })

  it('bundles every font with its SIL Open Font License next to it', () => {
    const files = readdirSync(fontDir)
    for (const s of STYLES) {
      expect(files).toContain(`${s.id}.woff2`)
      expect(readFileSync(`${fontDir}/OFL-${s.id}.txt`, 'utf8')).toMatch(/SIL Open Font License, Version 1\.1/)
    }
  })

  it('declares each font from the bundled file, never from the web', () => {
    const css = readFileSync(`${root}/src/features/signatures/signatures.css`, 'utf8')
    for (const s of STYLES) {
      expect(css).toMatch(new RegExp(`font-family: "${s.family}";[^}]*url\\("\\./fonts/${s.id}\\.woff2"\\)`))
    }
    expect(css).not.toMatch(/https?:\/\//)
  })

  it('the offline cache picks up the font files', () => {
    const config = readFileSync(`${root}/vite.config.ts`, 'utf8')
    const glob = /globPatterns: \['\*\*\/\*\.\{([^}]+)\}'\]/.exec(config)
    expect(glob?.[1].split(',')).toContain('woff2')
  })

  it('remembers her last pick, and has none at first', () => {
    expect(lastStyle()).toBeNull()
    rememberStyle('caveat')
    expect(lastStyle()).toBe('caveat')
  })

  it('ignores a stored pick that is not one of the three, and copes when storage is blocked', () => {
    localStorage.setItem('pdf-helper.signature-style', 'comic-sans')
    expect(lastStyle()).toBeNull()
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    expect(lastStyle()).toBeNull()
    expect(() => rememberStyle('caveat')).not.toThrow()
  })
})
