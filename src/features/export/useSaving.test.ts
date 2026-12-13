import { createElement, type ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { saveFile } from '../../shared/saveFile'
import { DocProvider } from '../../shared/DocContext'
import { NoticeProvider } from '../../shared/notice/NoticeContext'
import type { OpenDoc } from '../../shared/types'
import { useSaving } from './useSaving'

vi.mock('../../shared/saveFile', async importOriginal => ({
  ...(await importOriginal<typeof import('../../shared/saveFile')>()),
  saveFile: vi.fn(async () => false),
}))
vi.mock('./pageImages', () => ({ openPageImages: vi.fn() }))

const wrapper = ({ children }: { children: ReactNode }) =>
  createElement(DocProvider, null, createElement(NoticeProvider, null, children))

describe('useSaving', () => {
  it('opens the "Save as" window in the same step as the click, with no waiting first', async () => {
    const { result } = renderHook(() => useSaving('lease.pdf'), { wrapper })
    await act(async () => {
      const doc = { name: 'lease.pdf', pages: [{}, {}, {}] } as OpenDoc
      const done = result.current.save('png', new Uint8Array(), doc)
      // Chrome only opens the window while the click still counts, so no await may come first.
      expect(saveFile).toHaveBeenCalledWith('lease-filled.zip', expect.any(Function))
      await done
    })
    expect(result.current.state).toEqual({ status: 'idle' })
  })
})
