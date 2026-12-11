import { describe, it, expect } from 'vitest'
import { scoreCase, scoreField, sumScores } from './score'

describe('scoreField', () => {
  it('sorts each answer into correct, wrong, missed, invented or ok-blank', () => {
    expect(scoreField('Jane', 'jane')).toBe('correct')
    expect(scoreField('Jane', 'John')).toBe('wrong')
    expect(scoreField('Jane', undefined)).toBe('missed')
    expect(scoreField('Jane', '  ')).toBe('missed')
    expect(scoreField('', 'John')).toBe('invented')
    expect(scoreField('', undefined)).toBe('ok-blank')
  })

  it('counts an unticked box as blank', () => {
    expect(scoreField(true, true)).toBe('correct')
    expect(scoreField(true, false)).toBe('missed')
    expect(scoreField(false, undefined)).toBe('ok-blank')
    expect(scoreField(false, true)).toBe('invented')
  })

  it('takes any of the accepted alternatives', () => {
    const key = { value: 'NJ', accept: ['New Jersey'] }
    expect(scoreField(key, 'new jersey')).toBe('correct')
    expect(scoreField(key, 'NY')).toBe('wrong')
  })
})

describe('scoreCase', () => {
  it('scores every keyed box and gives accuracy over boxes that need a value', () => {
    const s = scoreCase(
      { a: 'Jane', b: '03/03/1985', c: '', d: true, e: 'x' },
      { a: 'Jane', b: 'March 3, 1985', c: 'oops', e: 'y' },
    )
    expect(s.perField).toEqual({ a: 'correct', b: 'correct', c: 'invented', d: 'missed', e: 'wrong' })
    expect(s).toMatchObject({ keyed: 4, correct: 2, wrong: 1, missed: 1, invented: 1, okBlank: 0, accuracy: 0.5 })
  })

  it('counts answers to boxes missing from the key as invented', () => {
    const s = scoreCase({ a: 'x' }, { a: 'x', z: 'extra' })
    expect(s.perField.z).toBe('invented')
  })

  it('adds scores up and recomputes accuracy', () => {
    const one = scoreCase({ a: 'x', b: 'y' }, { a: 'x' })
    const two = scoreCase({ a: 'x' }, { a: 'x' })
    expect(sumScores([one, two])).toMatchObject({ keyed: 3, correct: 2, missed: 1, accuracy: 2 / 3 })
  })
})
