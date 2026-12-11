import { describe, it, expect } from 'vitest'
import { toAiFields, type PageInfo } from './describeFields'

const widget = (o: Record<string, unknown>) => ({ subtype: 'Widget', rect: [100, 700, 300, 720], ...o })

describe('toAiFields', () => {
  it('turns widgets into boxes the AI understands', () => {
    const pages: PageInfo[] = [{
      page: 1,
      texts: [{ str: 'Name', x: 20, y: 705 }],
      annots: [
        widget({ fieldName: 'name', fieldType: 'Tx' }),
        widget({ fieldName: 'agree', fieldType: 'Btn', checkBox: true, exportValue: 'Yes', alternativeText: 'I agree' }),
        widget({ fieldName: 'state', fieldType: 'Ch', options: [{ exportValue: 'nj', displayValue: 'NJ' }, { exportValue: 'ny', displayValue: 'NY' }] }),
        widget({ fieldName: 'go', fieldType: 'Btn', pushButton: true }),
        widget({ fieldName: 'locked', fieldType: 'Tx', readOnly: true }),
        { subtype: 'Link', rect: [0, 0, 1, 1] },
      ],
    }]
    expect(toAiFields(pages)).toEqual([
      { name: 'name', type: 'text', page: 1, label: 'Name' },
      { name: 'agree', type: 'checkbox', page: 1, label: 'I agree' },
      { name: 'state', type: 'choice', page: 1, label: 'Name', options: [{ value: 'nj', label: 'NJ' }, { value: 'ny', label: 'NY' }] },
      { name: 'locked', type: 'text', page: 1, label: 'Name', readOnly: true },
    ])
  })

  it('keeps read-only boxes as context and counts them in the "Box N" numbers like the screen does', () => {
    const pages: PageInfo[] = [{ page: 1, texts: [], annots: [
      widget({ fieldName: 'f1_01[0]', fieldType: 'Tx', readOnly: true }),
      widget({ fieldName: 'f1_02[0]', fieldType: 'Tx' }),
    ] }]
    expect(toAiFields(pages)).toEqual([
      { name: 'f1_01[0]', type: 'text', page: 1, label: 'Box 1 on page 1', readOnly: true },
      { name: 'f1_02[0]', type: 'text', page: 1, label: 'Box 2 on page 1' },
    ])
  })

  it('merges radio buttons into one box whose choices are named by the words beside each button', () => {
    const pages: PageInfo[] = [{
      page: 3,
      texts: [{ str: 'Status', x: 20, y: 703 }, { str: 'Single', x: 120, y: 703 }, { str: 'Married', x: 220, y: 703 }],
      annots: [
        { subtype: 'Widget', fieldName: 'status', fieldType: 'Btn', radioButton: true, buttonValue: '0', rect: [100, 700, 115, 715] },
        { subtype: 'Widget', fieldName: 'status', fieldType: 'Btn', radioButton: true, buttonValue: '1', rect: [200, 700, 215, 715] },
      ],
    }]
    expect(toAiFields(pages)).toEqual([{
      name: 'status', type: 'radio', page: 3, label: 'Status',
      options: [{ value: '0', label: 'Single' }, { value: '1', label: 'Married' }],
    }])
  })

  it('sends a checkbox group (one name, different on-values) as a pick-one box', () => {
    const pages: PageInfo[] = [{
      page: 1,
      texts: [{ str: 'Married?', x: 20, y: 703 }, { str: 'Yes', x: 120, y: 703 }, { str: 'No', x: 220, y: 703 }],
      annots: [
        { subtype: 'Widget', fieldName: 'married', fieldType: 'Btn', checkBox: true, exportValue: 'Y', rect: [100, 700, 115, 715] },
        { subtype: 'Widget', fieldName: 'married', fieldType: 'Btn', checkBox: true, exportValue: 'N', rect: [200, 700, 215, 715] },
      ],
    }]
    expect(toAiFields(pages)).toEqual([{
      name: 'married', type: 'radio', page: 1, label: 'Married?',
      options: [{ value: 'Y', label: 'Yes' }, { value: 'N', label: 'No' }],
    }])
  })

  it('labels a lone checkbox by the words just right of it, not the box before it', () => {
    const pages: PageInfo[] = [{
      page: 1,
      texts: [{ str: 'Married?', x: 20, y: 703 }, { str: 'Yes', x: 120, y: 703 }, { str: 'No', x: 180, y: 703 }],
      annots: [
        { subtype: 'Widget', fieldName: 'yes', fieldType: 'Btn', checkBox: true, rect: [100, 700, 115, 715] },
        { subtype: 'Widget', fieldName: 'no', fieldType: 'Btn', checkBox: true, rect: [160, 700, 175, 715] },
      ],
    }]
    expect(toAiFields(pages).map(f => f.label)).toEqual(['Yes', 'No'])
  })

  it('names a box with no words near it "Box N on page P", never its inside name', () => {
    const pages: PageInfo[] = [{ page: 2, texts: [], annots: [
      widget({ fieldName: 'f1_01[0]', fieldType: 'Tx' }),
      widget({ fieldName: 'f1_02[0]', fieldType: 'Tx' }),
    ] }]
    expect(toAiFields(pages).map(f => f.label)).toEqual(['Box 1 on page 2', 'Box 2 on page 2'])
  })

  it('numbers the first part of a split box and gives checkboxes the row of the box on their line', () => {
    const texts = [{ str: 'Phone', x: 20, y: 703 }, { str: 'c.', x: 20, y: 603 }, { str: 'All other property', x: 34, y: 603 }]
    const pages: PageInfo[] = [{ page: 1, texts: [...texts, { str: 'Total', x: 400, y: 640 }], annots: [
      widget({ fieldName: 'Text1', fieldType: 'Tx', rect: [60, 700, 90, 712] }),
      widget({ fieldName: 'Text2', fieldType: 'Tx', rect: [94, 700, 150, 712] }),
      widget({ fieldName: 'real', fieldType: 'Btn', checkBox: true, exportValue: 'Yes', rect: [150, 601, 158, 609] }),
      widget({ fieldName: 'b', fieldType: 'Tx', rect: [400, 612, 440, 622] }),
      widget({ fieldName: 'c', fieldType: 'Tx', rect: [400, 600, 440, 610] }),
    ] }]
    const byName = Object.fromEntries(toAiFields(pages).map(f => [f.name, f]))
    expect([byName.Text1.label, byName.Text2.label]).toEqual(['Phone (part 1)', 'Phone (part 2)'])
    expect(byName.real.row).toBe(byName.c.row)
    expect(byName.real.row).toBeTruthy()
  })

  it('lists a text box shown on two pages only once', () => {
    const w = widget({ fieldName: 'name', fieldType: 'Tx' })
    const pages: PageInfo[] = [{ page: 1, texts: [], annots: [w] }, { page: 2, texts: [], annots: [w] }]
    expect(toAiFields(pages)).toHaveLength(1)
  })
})
