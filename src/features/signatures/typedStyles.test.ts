import { readdirSync, readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { STYLES, canWrite, cleanName, fontFaces, lastStyle, rememberStyle } from './typedStyles'
import { FONT_FILES } from './fontRanges'

const root = process.cwd()
const fontDir = `${root}/src/features/signatures/fonts`
const [fancy, neat, casual] = STYLES
const writers = (name: string) => STYLES.filter(s => canWrite(s, name)).map(s => s.label)

afterEach(() => { localStorage.clear(); vi.restoreAllMocks() })

describe('typed signature styles', () => {
  it('offers exactly three different handwriting fonts', () => {
    expect(STYLES).toHaveLength(3)
    expect(new Set(STYLES.map(s => s.family)).size).toBe(3)
    expect(new Set(STYLES.map(s => s.label)).size).toBe(3)
  })

  it('bundles every font file, with more than basic letters, and its SIL Open Font License beside it', () => {
    const files = readdirSync(fontDir)
    for (const s of STYLES) {
      const subsets = Object.keys(FONT_FILES[s.id])
      expect(subsets).toEqual(expect.arrayContaining(['latin', 'latin-ext']))
      for (const subset of subsets) expect(files).toContain(`${s.id}-${subset}.woff2`)
      expect(readFileSync(`${fontDir}/OFL-${s.id}.txt`, 'utf8')).toMatch(/SIL Open Font License, Version 1\.1/)
    }
  })

  it('makes one font face per bundled file, limited to the letters that file has', () => {
    const faces = fontFaces(file => `/assets/${file}`)
    expect(faces).toHaveLength(Object.values(FONT_FILES).reduce((n, f) => n + Object.keys(f).length, 0))
    expect(faces).toContainEqual({
      family: 'Dancing Script', src: 'url("/assets/dancing-script-vietnamese.woff2") format("woff2")',
      unicodeRange: FONT_FILES['dancing-script'].vietnamese,
    })
    expect(faces.every(f => /^url\("\/assets\/[a-z-]+\.woff2"\)/.test(f.src))).toBe(true)
  })

  it('the offline cache picks up the font files', () => {
    const config = readFileSync(`${root}/vite.config.ts`, 'utf8')
    const glob = /globPatterns: \['\*\*\/\*\.\{([^}]+)\}'\]/.exec(config)
    expect(glob?.[1].split(',')).toContain('woff2')
  })

  it('knows which styles can write every letter of a name', () => {
    expect(writers('Ana Ruiz-O\'Neil')).toEqual(['Fancy', 'Neat', 'Casual'])
    expect(writers('Łucja Żak Đorđević')).toEqual(['Fancy', 'Neat', 'Casual'])
    expect(writers('Nguyễn Thị Hằng')).toEqual(['Fancy', 'Neat'])
    expect(writers('Иван Петров')).toEqual(['Fancy', 'Casual'])
    expect(writers('王小明')).toEqual([])
    expect(canWrite(neat, 'Ana 王')).toBe(false)
    expect(canWrite(fancy, '')).toBe(false)
    expect(canWrite(casual, 'Ana')).toBe(true)
  })

  it('cleans a name: trims, squeezes runs of spaces and joins accents to their letters', () => {
    expect(cleanName('  Ana \t  Ruiz  ')).toBe('Ana Ruiz')
    expect(cleanName('José')).toBe('José')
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
