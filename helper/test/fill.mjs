import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildPrompt, parseAnswer, cleanValues, checkRequest } from '../fill.mjs'

const fields = [
  { name: 'Full name', type: 'text', page: 1, label: 'Name' },
  { name: 'Agree', type: 'checkbox', page: 1 },
  { name: 'Color', type: 'radio', page: 1, options: ['Red', 'Blue'] },
  { name: 'State', type: 'choice', page: 2, options: ['NJ', 'NY'] },
]

test('prompt lists the boxes and details as data and asks for JSON only', () => {
  const p = buildPrompt(fields, { name: 'Jane Sample' })
  assert.match(p, /ONLY/)
  assert.match(p, /JSON/)
  assert.ok(p.includes('"Full name"'))
  assert.ok(p.includes('Jane Sample'))
  assert.match(p, /do not run commands/i)
})

test('parseAnswer reads plain JSON', () => {
  assert.deepEqual(parseAnswer('{"values":{"a":"b"}}'), { a: 'b' })
})

test('parseAnswer finds JSON inside a code fence or extra words', () => {
  assert.deepEqual(parseAnswer('Sure!\n```json\n{"values":{"a":true}}\n```'), { a: true })
})

test('parseAnswer accepts a bare map without "values"', () => {
  assert.deepEqual(parseAnswer('{"a":"x"}'), { a: 'x' })
})

test('parseAnswer throws on text that is not JSON', () => {
  assert.throws(() => parseAnswer('I cannot help'))
})

test('cleanValues keeps only known names and valid values', () => {
  const out = cleanValues({
    'Full name': ' Jane Sample ',
    Agree: true,
    Color: 'blue',
    State: 'CA',
    Hacker: 'x',
  }, fields)
  assert.deepEqual(out, { 'Full name': 'Jane Sample', Agree: true, Color: 'Blue' })
})

test('cleanValues drops empty text and wrong types', () => {
  const out = cleanValues({ 'Full name': '', Agree: 'maybe', Color: 3 }, fields)
  assert.deepEqual(out, {})
})

test('cleanValues accepts "true"/"false" strings for checkboxes', () => {
  assert.deepEqual(cleanValues({ Agree: 'false' }, fields), { Agree: false })
})

test('cleanValues cuts very long text', () => {
  const out = cleanValues({ 'Full name': 'x'.repeat(5000) }, fields)
  assert.equal(out['Full name'].length, 2000)
})

test('checkRequest accepts a good body', () => {
  const r = checkRequest({ fields, details: { name: 'L' } })
  assert.equal(r.fields.length, 4)
  assert.deepEqual(r.details, { name: 'L' })
})

test('checkRequest keeps the section and table row of a box', () => {
  const r = checkRequest({ fields: [{ name: 'a', type: 'text', section: 'INCOME', row: '5a. Salary', extra: 1 }], details: {} })
  assert.deepEqual(r.fields, [{ name: 'a', type: 'text', section: 'INCOME', row: '5a. Salary' }])
})

test('checkRequest rejects bad bodies', () => {
  assert.throws(() => checkRequest(null))
  assert.throws(() => checkRequest({ fields: 'x', details: {} }))
  assert.throws(() => checkRequest({ fields: [{ name: 1, type: 'text' }], details: {} }))
  assert.throws(() => checkRequest({ fields: [{ name: 'a', type: 'weird' }], details: {} }))
  assert.throws(() => checkRequest({ fields: [], details: { a: 5 } }))
})
