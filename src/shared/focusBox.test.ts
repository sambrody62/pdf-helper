import { describe, it, expect } from 'vitest'
import { focusBox } from './focusBox'

const box = (name: string) => {
  const el = document.createElement('input')
  el.dataset.field = name
  document.body.append(el)
  return el
}

describe('focusBox', () => {
  it('marks the box she jumped to so she can see where she landed, and only that one', () => {
    const [a, b] = [box('a'), box('b')]
    focusBox('a', undefined)
    expect(a).toHaveAttribute('data-landed')
    focusBox('b', undefined)
    expect(a).not.toHaveAttribute('data-landed')
    expect(b).toHaveAttribute('data-landed')
  })
})
