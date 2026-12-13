import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QuestionCard } from './QuestionCard'
import { CheckAnswer, Choices, Draft } from './questionParts'

const card = (over: Partial<Parameters<typeof QuestionCard>[0]> = {}) => {
  const props = { title: 'What county do you live in?', onLeave: vi.fn(), onClose: vi.fn(), children: null, ...over }
  render(<QuestionCard {...props} />)
  return props
}

describe('QuestionCard', () => {
  it('shows the title, then the part line, then the answer', () => {
    card({ part: 'Part 1 of 3 · About you · 1 question', children: <p>answer here</p> })
    const region = screen.getByRole('region', { name: 'What county do you live in?' })
    expect(region).toHaveTextContent(/What county do you live in\?.*Part 1 of 3 · About you · 1 question.*answer here/)
  })

  it('What does this mean? toggles the help, which ends with the not-legal-advice line', async () => {
    card({ help: 'The county where your home is.' })
    const meaning = screen.getByRole('button', { name: 'What does this mean?' })
    expect(meaning).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(meaning)
    expect(meaning).toHaveAttribute('aria-expanded', 'true')
    const help = screen.getByRole('region', { name: 'What does this mean?' })
    expect(help).toHaveTextContent(/^The county where your home is\.This tells what the words mean\. It is not legal advice\.$/)
    await userEvent.click(meaning)
    expect(screen.queryByText('The county where your home is.')).not.toBeInTheDocument()
  })

  it('has no help button when there is no help', () => {
    card()
    expect(screen.queryByRole('button', { name: 'What does this mean?' })).not.toBeInTheDocument()
  })

  it("offers I don't know, I'll find it later and Not for me", async () => {
    const props = card()
    await userEvent.click(screen.getByRole('button', { name: "I'll find it later" }))
    expect(props.onLeave).toHaveBeenCalledWith("I'll find it later")
    expect(screen.getByRole('button', { name: "I don't know" })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Not for me' })).toBeInTheDocument()
  })

  it('hides Not for me for a required box', () => {
    card({ required: true })
    expect(screen.queryByRole('button', { name: 'Not for me' })).not.toBeInTheDocument()
  })

  it('the X closes the card', async () => {
    const props = card()
    await userEvent.click(screen.getByRole('button', { name: 'Close question' }))
    expect(props.onClose).toHaveBeenCalled()
  })
})

describe('question answers', () => {
  it('the ask Save button is off until she types something', async () => {
    const onSave = vi.fn()
    const onDraft = vi.fn()
    const { rerender } = render(<Draft label="Answer: County" value="" onDraft={onDraft} onSave={onSave} />)
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    await userEvent.type(screen.getByRole('textbox', { name: 'Answer: County' }), 'M')
    expect(onDraft).toHaveBeenCalledWith('M')
    rerender(<Draft label="Answer: County" value="  " onDraft={onDraft} onSave={onSave} />)
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    rerender(<Draft label="Answer: County" value=" Mercer " onDraft={onDraft} onSave={onSave} />)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSave).toHaveBeenCalledWith('Mercer')
  })

  it('Enter in the answer box saves it', async () => {
    const onSave = vi.fn()
    render(<Draft label="Answer: County" value="Mercer" onDraft={() => {}} onSave={onSave} />)
    await userEvent.type(screen.getByRole('textbox', { name: 'Answer: County' }), '{Enter}')
    expect(onSave).toHaveBeenCalledWith('Mercer')
  })

  it('four or more choices are marked for two columns (when the card is wide); fewer stay in one', () => {
    const { rerender, container } = render(<Choices choices={['A', 'B', 'C', 'D']} onChoose={() => {}} />)
    expect(container.querySelector('.ph-ask-choices')).toHaveAttribute('data-many')
    rerender(<Choices choices={['Myself', 'A business']} onChoose={() => {}} />)
    expect(container.querySelector('.ph-ask-choices')).not.toHaveAttribute('data-many')
  })

  it('a choice is a big button that answers with its words', async () => {
    const onChoose = vi.fn()
    render(<Choices choices={['Myself', 'A business']} onChoose={onChoose} />)
    await userEvent.click(screen.getByRole('button', { name: 'A business' }))
    expect(onChoose).toHaveBeenCalledWith('A business')
  })

  it('a check shows the suggestion and its source; Use this accepts and Change it goes to the box', async () => {
    const onUse = vi.fn()
    const onChangeIt = vi.fn()
    render(<CheckAnswer label="Full name" value="Jane" source="From your details" onUse={onUse} onChangeIt={onChangeIt} />)
    expect(screen.getByText('Jane')).toBeInTheDocument()
    expect(screen.getByText('From your details')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Use this: Full name' }))
    expect(onUse).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Change it: Full name' }))
    expect(onChangeIt).toHaveBeenCalled()
  })
})
