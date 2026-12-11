import { describe, it, expect } from 'vitest'
import { buildFillRequest, FILL_SYSTEM, type FillField } from './aiFillPrompt'

const fields: FillField[] = [
  { name: 'first', type: 'text', page: 1, label: 'First name' },
  { name: 'agree', type: 'checkbox', page: 1, label: 'I agree' },
  { name: 'status', type: 'radio', page: 2, label: 'Status', options: [{ value: '1', label: 'Single' }, { value: '2', label: 'Married' }] },
  { name: 'blank:p0:1:2:3:4', type: 'text', page: 2, label: 'Signed on' },
]

describe('buildFillRequest', () => {
  it('lists each box by a short id with its type, page, label and options', () => {
    const { user } = buildFillRequest({ fields, details: {} })
    expect(user).toContain('f1 | text | p1 | First name | name: first')
    expect(user).toContain('f2 | checkbox | p1 | I agree | name: agree')
    expect(user).toContain('f3 | radio | p2 | Status | name: status | options: "1"=Single; "2"=Married')
  })

  it('leaves out the made-up names of blank lines', () => {
    const { user } = buildFillRequest({ fields, details: {} })
    expect(user).toContain('f4 | text | p2 | Signed on\n')
    expect(user).not.toContain('blank:p0')
  })

  it('adds the details and documents as data blocks', () => {
    const { user } = buildFillRequest({
      fields,
      details: { name: 'Jane Doe', phone: '555-1234' },
      documents: [{ title: 'Lease', text: 'Rent is $900.' }],
    })
    expect(user).toContain('<details>\nname: Jane Doe\nphone: 555-1234\n</details>')
    expect(user).toContain('<document title="Lease">\nRent is $900.\n</document>')
  })

  it('says when there are no details or documents', () => {
    const { user } = buildFillRequest({ fields, details: {} })
    expect(user).toContain('<details>\n(none)\n</details>')
    expect(user).not.toContain('<document')
  })

  it('keeps the rules in a fixed system prompt', () => {
    expect(buildFillRequest({ fields, details: {} }).system).toBe(FILL_SYSTEM)
    expect(FILL_SYSTEM).toMatch(/never guess/i)
  })

  it('limits answers and unsure ids to the boxes it was given', () => {
    const { schema } = buildFillRequest({ fields, details: {} })
    const ids = ['f1', 'f2', 'f3', 'f4']
    type Obj = { additionalProperties: boolean; required: string[]; properties: Record<string, { items: Obj & { enum: string[] } }> & { id: { enum: string[] } } }
    const s = schema as unknown as Obj
    expect(s.additionalProperties).toBe(false)
    expect(s.required).toEqual(['answers', 'unsure'])
    expect(s.properties.answers.items.properties.id.enum).toEqual(ids)
    expect(s.properties.answers.items.additionalProperties).toBe(false)
    expect(s.properties.unsure.items.enum).toEqual(ids)
  })
})
