// Label rules checked on small PDFs built the way real forms lay out their boxes.
import { describe, it, expect } from 'vitest'
import { box, build, labels, tip } from './formLabels.testUtils'

describe('captions above boxes (cells with the words in their top corner)', () => {
  it('gives each box its own caption, not the one of the box before it', async () => {
    const fields = await build((page, form, text) => {
      text('Step 1:', 36, 696, 10)
      text('First name and middle initial', 98, 701, 7)
      text('Last name', 278, 701, 7)
      box(form, page, 'f1', 95, 684, 178)
      box(form, page, 'f2', 275, 684, 199)
      text('Work Phone', 26, 390, 9.5)
      text('Occupation', 103, 390, 9.5)
      box(form, page, 'Occup', 102, 372, 198, 16)
      box(form, page, 'Work', 25, 373, 72, 15)
    })
    expect(labels(fields)).toEqual({
      f1: 'First name and middle initial', f2: 'Last name', Occup: 'Occupation', Work: 'Work Phone',
    })
  })

  it('joins a caption written on two lines', async () => {
    const fields = await build((page, form, text) => {
      text('First date of', 395, 68, 8)
      text('employment', 395, 59, 8)
      box(form, page, 'date', 390, 36, 77, 12)
    })
    expect(fields[0].label).toBe('First date of employment')
  })
})

describe('checkbox words', () => {
  it('names each stacked checkbox by the words on its own line', async () => {
    const fields = await build((page, form, text) => {
      text('Single', 126, 627, 7)
      text('Married filing jointly', 126, 615, 7)
      text('Head of household', 126, 603, 7)
      for (const [i, y] of [626, 614, 602].entries()) {
        form.createCheckBox(`c${i}`).addToPage(page, { x: 115, y, width: 8, height: 8, borderWidth: 0 })
      }
    })
    expect(fields.map(f => f.label)).toEqual(['Single', 'Married filing jointly', 'Head of household'])
  })
})

describe('tooltips', () => {
  it('uses a written tooltip, but not "undefined", a bare number or one copied from a wrong name', async () => {
    const fields = await build((page, form, text) => {
      tip(box(form, page, 'a', 300, 700, 100), 'Your home phone')
      text('Fax', 250, 663)
      tip(box(form, page, 'undefined_3', 300, 660, 100), 'undefined')
      text('Employment income:', 126, 575, 12)
      text('$_________________ Monthly Gross', 306, 575, 12)
      tip(box(form, page, '1', 313, 574, 113, 12), '[1]')
      text("Employee's name:", 126, 561, 12)
      tip(box(form, page, 'Monthly Gross 1', 306, 560, 207, 13), 'Monthly Gross [1]')
    })
    expect(labels(fields)).toEqual({
      a: 'Your home phone', undefined_3: 'Fax', 1: 'Employment income', 'Monthly Gross 1': "Employee's name",
    })
  })
})

describe('never a useless label when better words exist', () => {
  it('reads the words of a line the box sits on, cutting off the blank part', async () => {
    const fields = await build((page, form, text) => {
      text('Date From: _________ To:____________', 108, 626, 12)
      box(form, page, 'from', 171, 624, 60, 13)
      box(form, page, 'to', 252, 624, 80, 13)
    })
    expect(labels(fields)).toEqual({ from: 'Date From', to: 'To' })
  })

  it('numbers every part of a split phone box, the first one too', async () => {
    const fields = await build((page, form, text) => {
      text('Phone (', 90, 606, 12)
      text(') _____-______', 149, 606, 12)
      box(form, page, 'Text251', 131, 603, 20, 12)
      box(form, page, 'undefined_4', 159, 605, 34, 13)
      box(form, page, 'undefined_5', 197, 605, 40, 13)
    })
    expect(labels(fields)).toEqual({ Text251: 'Phone (part 1)', undefined_4: 'Phone (part 2)', undefined_5: 'Phone (part 3)' })
  })

  it('reads a caption printed under a line', async () => {
    const fields = await build((page, form, text) => {
      text('Director', 396, 585)
      box(form, page, 'Text255', 299, 598, 221, 16)
    })
    expect(fields[0].label).toBe('Director')
  })

  it('falls back to a readable inside name before "Box N on page P"', async () => {
    const fields = await build((page, form) => {
      box(form, page, 'Employer_Name[0]', 100, 600, 200)
      box(form, page, 'topmostSubform[0].Page1[0].TextField12[0]', 100, 400, 200)
    })
    expect(fields.map(f => f.label)).toEqual(['Employer Name', 'Box 2 on page 1'])
  })

  it('takes the lead of a numbered tax-form line, not its second line', async () => {
    const fields = await build((page, form, text) => {
      text('(a)', 122, 314)
      text('Multiply the number of qualifying children under age 17 by', 137, 314)
      text('$2,200 . . . . . . . . . .', 137, 303)
      text('3(a)', 392, 303)
      box(form, page, 'f6', 418, 300, 64, 12)
      text('(b)', 122, 291)
      text('Multiply the number of other dependents by $500', 137, 291)
      text('3(b)', 392, 291)
      box(form, page, 'f7', 418, 288, 64, 12)
    })
    expect(fields.map(f => f.label)).toEqual([
      '3(a) Multiply the number of qualifying children under age 17 by $2,200',
      '3(b) Multiply the number of other dependents by $500',
    ])
  })
})

describe('table rows', () => {
  it('names a money box by its row and its column', async () => {
    const fields = await build((page, form, text) => {
      text('5.', 36, 653)
      text('Income', 51, 653)
      text('Last month', 477, 637)
      text('Average', 529, 649)
      text('monthly', 529, 638)
      for (const [i, [mark, words, y]] of ([['a.', 'Salary or wages', 628], ['b.', 'Overtime', 616]] as const).entries()) {
        text(mark, 51, y)
        text(`${words} .......................`, 66, y)
        tip(box(form, page, `last${i}`, 482, y - 3, 45, 10), 'Last month')
        box(form, page, `avg${i}`, 530, y - 3, 45, 10)
      }
    })
    expect(fields.map(f => [f.label, f.row])).toEqual([
      ['5a. Salary or wages – Last month', '5a. Salary or wages'],
      ['5a. Salary or wages – Average monthly', '5a. Salary or wages'],
      ['5b. Overtime – Last month', '5b. Overtime'],
      ['5b. Overtime – Average monthly', '5b. Overtime'],
    ])
  })
})

describe('more table and split-box rules', () => {
  it('names table rows by a bare number and joins heading marks like "(a)"', async () => {
    const fields = await build((page, form, text) => {
      text('(a)', 127, 687, 7)
      text('Amount', 137, 687, 7)
      text('due', 138, 678, 7)
      for (const [i, y] of [636, 612].entries()) {
        text(`${i + 1}`, 60, y + 3, 9)
        box(form, page, `amt${i}`, 108, y, 71, 12)
      }
    })
    expect(fields.map(f => f.label)).toEqual(['1 – (a) Amount due', '2 – (a) Amount due'])
  })

  it('numbers the parts of a long split box and skips the caption of the row below', async () => {
    const fields = await build((page, form, text) => {
      text('VEHICLE IDENTIFICATION NUMBER', 42, 680, 6)
      for (let i = 0; i < 10; i++) box(form, page, `vin${i}`, 42 + i * 16, 664, 14, 14)
      text('MODEL OR SERIES', 202, 657, 6)
      box(form, page, 'model', 200, 636, 90, 18)
    })
    expect(fields.slice(0, 2).map(f => f.label)).toEqual(['VEHICLE IDENTIFICATION NUMBER (part 1)', 'VEHICLE IDENTIFICATION NUMBER (part 2)'])
    expect(fields[9].label).toBe('VEHICLE IDENTIFICATION NUMBER (part 10)')
    expect(fields[10].label).toBe('MODEL OR SERIES')
  })
})

describe('section headings', () => {
  it('gives each box the nearest heading above it: capitals, bigger words or a margin heading', async () => {
    const fields = await build((page, form, text) => {
      for (const y of [760, 750, 740]) text('Fill in every box that applies to you and leave the rest of them empty.', 36, y)
      text('THIS SECTION TO BE COMPLETED BY APPLICANT:', 90, 700, 9)
      text('NAME:', 90, 680, 9)
      box(form, page, 'name', 130, 678, 130, 13)
      text('Employers', 36, 600, 10)
      text('Only', 36, 588, 10)
      text("Employer's name and address", 98, 602, 8)
      box(form, page, 'emp', 95, 570, 290, 30)
      text('Primary', 23, 500, 10)
      text('Insurance', 23, 488, 10)
      text('Group Number', 402, 500)
      box(form, page, 'grp', 401, 482, 96, 16)
    })
    expect(fields.map(f => [f.label, f.section])).toEqual([
      ['NAME', 'THIS SECTION TO BE COMPLETED BY APPLICANT'],
      ["Employer's name and address", 'Employers Only'],
      ['Group Number', 'Primary Insurance'],
    ])
  })

  it('leaves out the section when there is no heading', async () => {
    const fields = await build((page, form, text) => {
      text('Name', 20, 703)
      box(form, page, 'n', 60, 700, 200)
    })
    expect(fields[0].section).toBeUndefined()
  })
})
