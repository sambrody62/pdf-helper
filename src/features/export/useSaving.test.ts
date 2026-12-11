import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { saveFile } from '../../shared/saveFile'
import { DocProvider } from '../../shared/DocContext'
import { useSaving } from './useSaving'

vi.mock('../../shared/saveFile', async importOriginal => ({
  ...(await importOriginal<typeof import('../../shared/saveFile')>()),
  saveFile: vi.fn(async () => false),
}))
vi.mock('./pageImages', () => ({ openPageImages: vi.fn() }))

describe('useSaving', () => {
  it('opens the "Save as" window in the same step as the click, with no waiting first', async () => {
    const { result } = renderHook(() => useSaving('lease.pdf', () => {}), { wrapper: DocProvider })
    await act(async () => {
      const done = result.current.save('png', new Uint8Array(), 3)
      // Chrome only opens the window while the click still counts, so no await may come first.
      expect(saveFile).toHaveBeenCalledWith('lease-filled.zip', expect.any(Function))
      await done
    })
    expect(result.current.state).toEqual({ status: 'idle' })
  })
})
