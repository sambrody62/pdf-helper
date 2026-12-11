import { describe, expect, it } from 'vitest'
import { dropNonInk } from './blobs'

/** Grid of '#' (ink) and '.' (paper) into an alpha mask. */
function mask(rows: string[]): { alpha: Uint8Array; w: number; h: number } {
  const w = rows[0].length, h = rows.length
  const alpha = new Uint8Array(w * h)
  rows.join('').split('').forEach((c, i) => { alpha[i] = c === '#' ? 255 : 0 })
  return { alpha, w, h }
}

const show = (alpha: Uint8Array, w: number) =>
  Array.from(alpha).map((a) => (a ? '#' : '.')).join('').match(new RegExp(`.{${w}}`, 'g'))

describe('dropNonInk', () => {
  it('drops a big solid patch and keeps a thin line', () => {
    const m = mask([
      '..........',
      '.######...',
      '..........',
      '.....#####',
      '.....#####',
      '.....#####',
      '.....#####',
      '.....#####',
    ])
    dropNonInk(m.alpha, m.w, m.h, 2)
    expect(show(m.alpha, m.w)).toEqual([
      '..........',
      '.######...',
      '..........',
      '..........',
      '..........',
      '..........',
      '..........',
      '..........',
    ])
  })

  it('keeps a thin line that touches the edge', () => {
    const m = mask(['......', '######', '......'])
    dropNonInk(m.alpha, m.w, m.h, 2)
    expect(show(m.alpha, m.w)).toEqual(['......', '######', '......'])
  })

  it('keeps a pen line that runs into a big dark patch, and drops the patch', () => {
    const m = mask([
      '...........######',
      '...........######',
      '.################',
      '...........######',
      '...........######',
      '...........######',
    ])
    dropNonInk(m.alpha, m.w, m.h, 1)
    expect(show(m.alpha, m.w)).toEqual([
      '.................',
      '.................',
      '.########........',
      '.................',
      '.................',
      '.................',
    ])
  })

  it('drops a thin dark sliver that runs along an edge', () => {
    const m = mask([
      '######################',
      '...........###########',
      '......................',
      '..#########...........',
      '......................',
    ])
    dropNonInk(m.alpha, m.w, m.h, 2)
    expect(show(m.alpha, m.w)).toEqual([
      '......................',
      '......................',
      '......................',
      '..#########...........',
      '......................',
    ])
  })

  it('drops the thin tip left over beside a big dark patch', () => {
    const m = mask([
      '...........',
      '.....######',
      '......#####',
      '.##########',
      '......#####',
      '.....######',
      '...........',
      '...........',
      '...........',
      '...........',
      '.#######...',
      '...........',
    ])
    dropNonInk(m.alpha, m.w, m.h, 1)
    expect(show(m.alpha, m.w)).toEqual([
      '...........',
      '...........',
      '...........',
      '...........',
      '...........',
      '...........',
      '...........',
      '...........',
      '...........',
      '...........',
      '.#######...',
      '...........',
    ])
  })

})
