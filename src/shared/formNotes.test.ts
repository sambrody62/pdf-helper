import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  INSTRUCTION_CHARS, MAX_INSTRUCTIONS, addFormNote, deleteFormNote, formKeyFor, instructionPassages, instructionsFor,
  listFormNotes, subscribeFormNotes, type FormNote,
} from './formNotes'
import { memoryTable, resetFactDb } from './factDb.memory.testutil'

vi.mock('./factDb', () => import('./factDb.memory.testutil'))

beforeEach(resetFactDb)

const form = new Uint8Array([1, 2, 3])
const other = new Uint8Array([4, 5, 6])

const note = (formKey: string, text: string) =>
  ({ formKey, kind: 'note' as const, title: 'Your note', pages: [{ page: 1, text }] })

describe('form key', () => {
  it('is the SHA-256 of the form bytes, the same each time', async () => {
    expect(await formKeyFor(form)).toBe('039058c6f2c0cb492c533b0a4d14ef77cc0f78abccced5287d84a1a2011cfb81')
    expect(await formKeyFor(other)).not.toBe(await formKeyFor(form))
  })
})

describe('form notes store', () => {
  it('keeps notes for each form apart, oldest first, and removes them', async () => {
    const key = await formKeyFor(form)
    const a = await addFormNote(note(key, 'Use my maiden name'))
    await addFormNote(note(key, 'Leave section 4 blank'))
    await addFormNote(note(await formKeyFor(other), 'Not this form'))
    expect((await listFormNotes(key)).map(n => n.pages[0].text)).toEqual(['Use my maiden name', 'Leave section 4 blank'])
    await deleteFormNote(a.id)
    expect((await listFormNotes(key)).map(n => n.pages[0].text)).toEqual(['Leave section 4 blank'])
    expect(memoryTable('formNotes')).toHaveLength(2)
  })

  it('tells listeners after each change', async () => {
    const heard = vi.fn()
    const stop = subscribeFormNotes(heard)
    const n = await addFormNote(note('k', 'x'))
    await deleteFormNote(n.id)
    expect(heard).toHaveBeenCalledTimes(2)
    stop()
  })
})

describe('instructionPassages', () => {
  const file = (pages: string[]): FormNote => ({
    id: 'f', formKey: 'k', kind: 'file', title: 'Instructions', addedAt: '', pages: pages.map((text, i) => ({ page: i + 1, text })),
  })
  const typed: FormNote = { id: 'n', formKey: 'k', kind: 'note', title: 'Your note', addedAt: '', pages: [{ page: 1, text: 'Use my maiden name' }] }

  it('puts her typed notes first, marked as her own notes, then each page of a file with its page number', () => {
    expect(instructionPassages([file(['Page one words', 'Page two words']), typed], t => t)).toEqual([
      { title: 'Your note', text: 'Use my maiden name', kind: 'note' },
      { title: 'Instructions', text: 'Page one words', page: 1 },
      { title: 'Instructions', text: 'Page two words', page: 2 },
    ])
  })

  it('cuts long pages between words to the size the service takes, and keeps to the most it takes', () => {
    const long = Array.from({ length: 2000 }, (_, i) => `w${i}`).join(' ')
    const out = instructionPassages([file([long, long, long, long, long])], t => t)
    expect(out.length).toBe(MAX_INSTRUCTIONS)
    expect(out.every(p => p.text.length <= INSTRUCTION_CHARS && !p.text.startsWith(' '))).toBe(true)
    expect(out[0].text.split(' ')[0]).toBe('w0')
    expect(out[1].text.split(' ')[0]).toMatch(/^w\d+$/)
  })

  it('hides private numbers with the callback', () => {
    const out = instructionPassages([{ ...typed, pages: [{ page: 1, text: 'License D1234567' }] }], t => t.replace('D1234567', 'X'))
    expect(out[0].text).toBe('License X')
  })
})

describe('instructionsFor', () => {
  it('gives the saved passages for this form only, SSNs hidden by default', async () => {
    const key = await formKeyFor(form)
    await addFormNote(note(key, 'My SSN 123-45-6789 goes in box 2'))
    await addFormNote(note(await formKeyFor(other), 'other'))
    expect(await instructionsFor(form)).toEqual([{ title: 'Your note', text: 'My SSN [SSN on file] goes in box 2', kind: 'note' }])
    expect(await instructionsFor(form, t => t.replace('123-45-6789', '[SSN]'))).toEqual([
      { title: 'Your note', text: 'My SSN [SSN] goes in box 2', kind: 'note' },
    ])
  })
})
