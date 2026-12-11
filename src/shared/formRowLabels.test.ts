// Label rules for headings that wrap, boxes after checkboxes and checkboxes inside table rows.
import { describe, it, expect } from 'vitest'
import { PDFHexString, PDFName } from 'pdf-lib'
import { box, build, labels, tick, tip } from './formLabels.testUtils'

describe('headings on two lines', () => {
  it('keeps a centred title whose second line wraps under it', async () => {
    const fields = await build((page, form, text, font) => {
      const centred = (s: string, y: number) => text(s, 306 - font.widthOfTextAtSize(s, 13) / 2, y, 13)
      centred('Certification of Zero Income', 700)
      centred('(To be completed by all adult household members only, if applicable)', 684)
      for (const y of [650, 638, 626]) text('I hereby certify that I do not receive income from any of the sources below.', 72, y, 10)
      text('Printed Name of Applicant', 72, 560, 10)
      box(form, page, 'name', 72, 572, 200)
    })
    expect(fields[0].section).toBe('Certification of Zero Income (To be completed by all adult household members only, if applicable)')
  })

  it('does not take the start of a sentence ("Give Form to the") as a heading', async () => {
    const fields = await build((page, form, text) => {
      text('Request for Taxpayer', 200, 720, 14)
      text('Identification Number', 200, 704, 14)
      text('Give Form to the', 480, 712, 11)
      text('requester. Do not', 480, 700, 11)
      for (const y of [670, 660]) text('Before you begin. For guidance related to the purpose of this form, see the instructions.', 40, y)
      text('Name of entity/individual.', 40, 640)
      box(form, page, 'name', 40, 620, 500)
    })
    expect(fields[0].section).toBe('Request for Taxpayer Identification Number')
  })

  it('finishes a margin heading whose last word leads onto the next line', async () => {
    const fields = await build((page, form, text) => {
      text('Step 4', 36, 640, 11)
      text('Exempt from', 36, 600, 11)
      text('withholding', 36, 588, 11)
      for (const y of [610, 600, 590]) text('If you qualify, you can claim exemption from withholding this year.', 110, y)
      tick(form, page, 'exempt', 450, 588)
      text('I claim exemption', 462, 589)
    })
    expect(fields[0].section).toBe('Exempt from withholding')
  })

  it('keeps a title that ends on "From"', async () => {
    const fields = await build((page, form, text) => {
      for (const y of [700, 690, 680]) text('Answer every question on this page and explain any answer of yes.', 60, y)
      text('Person You Want Protection From', 40, 640, 12)
      text('Full name:', 40, 620)
      box(form, page, 'name', 90, 618, 200, 12)
    })
    expect(fields[0].section).toBe('Person You Want Protection From')
  })

  it('joins the wrapped second line of a bulleted question, lined up with its words, not its bullet', async () => {
    const fields = await build((page, form, text) => {
      for (const y of [700, 690, 680]) text('Answer every question on this page and explain any answer of yes.', 60, y)
      text('•', 49, 600, 11)
      text('Is there a possible Conflict of Interest? (Please see attached Conflict of', 60, 600, 11)
      text('Interest Policy for definitions)', 60, 587, 11)
      text('Yes', 60, 570)
      box(form, page, 'yes', 80, 568, 40, 12)
    })
    expect(fields[0].section).toBe('Is there a possible Conflict of Interest? (Please see attached Conflict of Interest Policy for definitions)')
  })
})

describe('a text box right after a checkbox', () => {
  it('takes the checkbox words that lead up to it', async () => {
    const fields = await build((page, form, text) => {
      tick(form, page, 'plaintiffBox', 100, 600)
      text('plaintiff', 112, 601)
      text('(name):', 146, 601)
      box(form, page, 'plaintiffName', 180, 598, 250, 12)
      tick(form, page, 'otherBox', 100, 580)
      text('other (describe):', 112, 581)
      box(form, page, 'otherWhat', 200, 578, 250, 12)
      tick(form, page, 'childBox', 100, 560)
      text('Number of child in my care', 112, 561)
      text('(including area code):', 240, 561)
      box(form, page, 'phone', 330, 558, 150, 12)
    })
    expect(labels(fields)).toMatchObject({
      plaintiffName: 'plaintiff (name)', otherWhat: 'other (describe)', phone: '(including area code)',
    })
  })

  it('puts the checkbox words before a short tooltip that only says what to write', async () => {
    const fields = await build((page, form, text) => {
      tick(form, page, 'defendantBox', 90, 600, 9)
      text('defendant', 109, 601)
      text('(name):', 151, 601)
      tip(box(form, page, 'defendantName', 185, 599, 380, 10), 'name')
      tick(form, page, 'otherBox', 90, 580, 9)
      text('other', 109, 581)
      tip(box(form, page, 'otherWhat', 140, 579, 380, 10), 'describe')
    })
    expect(labels(fields)).toMatchObject({ defendantName: 'defendant (name)', otherWhat: 'other – describe' })
  })

  it('leaves a checkbox with its own tooltip alone when it follows another checkbox', async () => {
    const fields = await build((page, form, text) => {
      tick(form, page, 'yes', 90, 600, 9)
      text('Yes', 102, 601)
      const no = form.createCheckBox('no')
      no.addToPage(page, { x: 130, y: 600, width: 9, height: 9, borderWidth: 0 })
      no.acroField.getWidgets()[0].dict.set(PDFName.of('TU'), PDFHexString.fromText('No'))
      text('No', 142, 601)
    })
    expect(labels(fields).no).toBe('No')
  })
})

describe('checkboxes inside a table row', () => {
  const assets = () => build((page, form, text) => {
    text('11.', 36, 653)
    text('Assets', 51, 653)
    text('Total', 530, 649)
    text('a.', 51, 628)
    text('Cash and checking accounts ...............................', 66, 628)
    box(form, page, 'cash', 530, 625, 45, 10)
    text('b.', 51, 616)
    text('Spousal support', 66, 616)
    tick(form, page, 'thisMarriage', 140, 615)
    text('from this marriage', 152, 616)
    tick(form, page, 'taxable', 240, 615)
    text('federally taxable .............', 252, 616)
    box(form, page, 'support', 530, 613, 45, 10)
    text('c.', 51, 604)
    text('All other property,', 66, 604)
    tick(form, page, 'real', 150, 603)
    text('real and', 162, 604)
    tick(form, page, 'personal', 200, 603)
    text('personal', 212, 604)
    text('(estimate fair market value minus the debts you owe) .....', 260, 604)
    box(form, page, 'property', 530, 601, 45, 10)
  })

  it('keeps the words that go on after the checkboxes in the row', async () => {
    const fields = await assets()
    const row = '11c. All other property, real and personal (estimate fair market value minus the debts you owe)'
    expect(labels(fields).property).toBe(`${row} – Total`)
    expect(labels(fields).support).toBe('11b. Spousal support – Total')
  })

  it('gives the checkboxes the row of the box they share a line with', async () => {
    const rows = Object.fromEntries((await assets()).map(f => [f.name, f.row]))
    expect(rows.real).toBe('11c. All other property, real and personal (estimate fair market value minus the debts you owe)')
    expect(rows.personal).toBe(rows.real)
    expect(rows.thisMarriage).toBe('11b. Spousal support')
    expect(rows.taxable).toBe('11b. Spousal support')
  })
})
