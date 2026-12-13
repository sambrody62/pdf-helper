import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { readFormData } from './formFields'
import { loadPdfjs } from './formPdf.testUtils'
import { readBlanks, readSignLines } from './readBlanks'
import { herDates, signBoxes } from './signDateBoxes'

const CASES = join(__dirname, '../../eval/cases')

/** The real form's boxes (with its blank lines) and its lines to sign on. */
async function open(name: string) {
  const pdf = await loadPdfjs(new Uint8Array(readFileSync(join(CASES, name, 'form.pdf'))))
  const fields = [...(await readFormData(pdf)).fields, ...(await readBlanks(pdf))]
  return { fields, lines: await readSignLines(pdf) }
}

const signs = async (name: string) => {
  const { fields, lines } = await open(name)
  return signBoxes(fields, lines).map(s => [s.source, s.label])
}
const dates = async (name: string) => {
  const { fields, lines } = await open(name)
  return herDates(fields, lines, () => true).map(d => d.field.name)
}

describe('her places to sign and dates on real forms', () => {
  it('MC-040: the party-or-attorney line is hers; the proof of service is signed by the person who mails it', async () => {
    expect(await signs('ca-mc040-change-address')).toEqual([[0, '(SIGNATURE OF PARTY OR ATTORNEY)']])
    expect(await dates('ca-mc040-change-address')).toEqual(['MC-040[0].Page1[0].sign[0].Date[0]'])
  })

  it('FL-150: the declarant line and its date are hers; the attorney’s page-3 line and date are not', async () => {
    expect(await signs('ca-fl150-income-expense')).toEqual([[0, '(SIGNATURE OF DECLARANT)']])
    expect(await dates('ca-fl150-income-expense')).toEqual(['FL-150[0].Page1[0].Signdate[0]'])
  })

  it('rental form: one signature per employee line (the form box, not the line under it), and not the employer’s date', async () => {
    expect(await signs('rental-modoc-ha')).toEqual([[9, 'Employee’s Signature'], [10, 'Employee’s Signature']])
    expect(await dates('rental-modoc-ha')).toEqual(['Text259', 'Text279'])
  })

  it('FA-4134V: a printed line with an arrow at its start and "Signature" under it is a place to sign', async () => {
    expect(await signs('wi-fa4134v-mediation')).toEqual([[1, 'Signature']])
    expect((await dates('wi-fa4134v-mediation')).length).toBe(1)
  })

  it('W-9: the space after "Signature of U.S. person", before "Date", is a place to sign', async () => {
    expect(await signs('irs-w9-individual')).toEqual([[0, 'Signature of U.S. person']])
  })
}, 60000)
