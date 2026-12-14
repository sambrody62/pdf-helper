import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TypeName } from './TypeName'
import { addTypedFonts, typedSignature } from './canvasGlue'
import { STYLES } from './typedStyles'
import { saveDetails, EMPTY_DETAILS } from '../../shared/myDetails'
import type { SignatureImage } from './types'

vi.mock('./canvasGlue', () => ({
  drawPadToSignature: vi.fn(), videoToSignature: vi.fn(), typedSignature: vi.fn(), addTypedFonts: vi.fn(),
}))

afterEach(() => { cleanup(); localStorage.clear(); vi.mocked(typedSignature).mockReset() })

const IMG = { dataUrl: 'data:image/png;base64,TYPED', aspect: 5 }
const nameBox = () => screen.getByRole('textbox', { name: 'Your name' })
const choices = () => screen.queryAllByRole('button').filter(b => b.closest('.sig-styles'))
const preview = (b: HTMLElement) => b.querySelector('[aria-hidden="true"]') as HTMLElement

function setup() {
  const onDone = vi.fn()
  const onBack = vi.fn()
  const user = userEvent.setup()
  render(<TypeName onDone={onDone} onBack={onBack} />)
  return { user, onDone, onBack }
}

describe('TypeName', () => {
  it('adds the bundled fonts and puts the cursor in the name box', () => {
    setup()
    expect(addTypedFonts).toHaveBeenCalled()
    expect(nameBox()).toHaveFocus()
  })

  it('starts with her first and last name from My details', () => {
    saveDetails({ ...EMPTY_DETAILS, firstName: 'Ana', middleName: 'M', lastName: 'Ruiz' })
    setup()
    expect(nameBox()).toHaveValue('Ana Ruiz')
  })

  it('starts empty with no saved name, and shows no choices until she types', async () => {
    const { user } = setup()
    expect(nameBox()).toHaveValue('')
    expect(choices()).toHaveLength(0)
    await user.type(nameBox(), 'Ana Ruiz')
    expect(choices()).toHaveLength(3)
  })

  it('shows her name in all three styles, as big buttons named by style', async () => {
    const { user } = setup()
    await user.type(nameBox(), 'Ana   Ruiz')
    expect(choices().map(b => b.textContent)).toEqual(['Ana RuizFancy', 'Ana RuizNeat', 'Ana RuizCasual'])
    expect(choices().map(b => preview(b).style.fontFamily.replace(/"/g, ''))).toEqual(['Great Vibes', 'Dancing Script', 'Caveat'])
  })

  it('tapping a style draws the cleaned name in it, hands it back and remembers the pick', async () => {
    vi.mocked(typedSignature).mockResolvedValue(IMG)
    const { user, onDone } = setup()
    await user.type(nameBox(), '  Ana   Ruiz ')
    await user.click(screen.getByRole('button', { name: 'Casual' }))
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(IMG))
    expect(typedSignature).toHaveBeenCalledWith('Ana Ruiz', STYLES[2])
    expect(localStorage.getItem('pdf-helper.signature-style')).toBe('caveat')
  })

  it('hides a style that cannot write every letter', async () => {
    const { user } = setup()
    await user.type(nameBox(), 'Иван')
    expect(choices().map(b => b.textContent)).toEqual(['ИванFancy', 'ИванCasual'])
  })

  it('asks her to draw it when no style can write the letters', async () => {
    const { user } = setup()
    await user.type(nameBox(), '王小明')
    expect(choices()).toHaveLength(0)
    expect(screen.getByText("We can't write some of these letters. Please draw it.")).toBeInTheDocument()
  })

  it('the pressed choice keeps focus and says it is busy while drawing; other taps wait', async () => {
    let finish: (img: SignatureImage) => void = () => {}
    vi.mocked(typedSignature).mockReturnValue(new Promise(r => { finish = r }))
    const { user, onDone } = setup()
    await user.type(nameBox(), 'Ana')
    const neat = screen.getByRole('button', { name: 'Neat' })
    await user.click(neat)
    expect(neat).toHaveFocus()
    expect(neat).toHaveAttribute('aria-busy', 'true')
    await user.click(screen.getByRole('button', { name: 'Fancy' }))
    expect(typedSignature).toHaveBeenCalledTimes(1)
    finish(IMG)
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
  })

  it('shrinks the preview for a long name instead of cutting it off', async () => {
    const { user } = setup()
    await user.type(nameBox(), 'Ana')
    const short = parseFloat(preview(choices()[0]).style.fontSize)
    await user.clear(nameBox())
    await user.type(nameBox(), 'Maria Guadalupe Hernandez-Castillo de la Cruz')
    expect(parseFloat(preview(choices()[0]).style.fontSize)).toBeLessThan(short)
  })

  it('marks her last pick next time', () => {
    localStorage.setItem('pdf-helper.signature-style', 'dancing-script')
    saveDetails({ ...EMPTY_DETAILS, firstName: 'Ana' })
    setup()
    expect(screen.getByRole('button', { name: /^Neat, your last pick$/ })).toHaveClass('sig-style--last')
    expect(screen.getByRole('button', { name: 'Fancy' })).not.toHaveClass('sig-style--last')
  })

  it('says what to do when the name could not be drawn', async () => {
    vi.mocked(typedSignature).mockResolvedValue(null)
    const { user, onDone } = setup()
    await user.type(nameBox(), 'Ana')
    await user.click(screen.getByRole('button', { name: 'Fancy' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn't write your name/i)
    expect(screen.getByRole('button', { name: 'Fancy' })).not.toHaveAttribute('aria-busy', 'true')
    expect(onDone).not.toHaveBeenCalled()
  })

  it('warns in plain words that a typed name may not be accepted, and has a way back', async () => {
    const { user, onBack } = setup()
    expect(screen.getByText("A typed name may not be accepted everywhere. Draw it if you're not sure.")).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(onBack).toHaveBeenCalled()
  })
})
