import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TypeName } from './TypeName'
import { typedSignature } from './canvasGlue'
import { saveDetails, EMPTY_DETAILS } from '../../shared/myDetails'

vi.mock('./canvasGlue', () => ({ drawPadToSignature: vi.fn(), videoToSignature: vi.fn(), typedSignature: vi.fn() }))

afterEach(() => { cleanup(); localStorage.clear(); vi.mocked(typedSignature).mockReset() })

const IMG = { dataUrl: 'data:image/png;base64,TYPED', aspect: 5 }
const nameBox = () => screen.getByRole('textbox', { name: 'Your name' })
const choices = () => screen.getAllByRole('button').filter(b => b.closest('.sig-styles'))

function setup() {
  const onDone = vi.fn()
  const onBack = vi.fn()
  const user = userEvent.setup()
  render(<TypeName onDone={onDone} onBack={onBack} />)
  return { user, onDone, onBack }
}

describe('TypeName', () => {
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
    await user.type(nameBox(), 'Ana Ruiz')
    expect(choices().map(b => b.textContent)).toEqual(['Ana RuizFancy', 'Ana RuizNeat', 'Ana RuizCasual'])
    const fonts = choices().map(b => (b.querySelector('[aria-hidden="true"]') as HTMLElement).style.fontFamily.replace(/"/g, ''))
    expect(fonts).toEqual(['Great Vibes', 'Dancing Script', 'Caveat'])
    expect(screen.getByRole('button', { name: 'Neat' })).toBeInTheDocument()
  })

  it('tapping a style draws it in that font, hands it back and remembers the pick', async () => {
    vi.mocked(typedSignature).mockResolvedValue(IMG)
    const { user, onDone } = setup()
    await user.type(nameBox(), '  Ana Ruiz ')
    await user.click(screen.getByRole('button', { name: 'Casual' }))
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(IMG))
    expect(typedSignature).toHaveBeenCalledWith('Ana Ruiz', 'Caveat')
    expect(localStorage.getItem('pdf-helper.signature-style')).toBe('caveat')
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
    expect(onDone).not.toHaveBeenCalled()
  })

  it('warns in plain words that a typed name may not be accepted, and has a way back', async () => {
    const { user, onBack } = setup()
    expect(screen.getByText("A typed name may not be accepted everywhere. Draw it if you're not sure.")).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(onBack).toHaveBeenCalled()
  })
})
