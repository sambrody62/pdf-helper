import { useDoc } from '../../shared/DocContext'
import { todayText } from '../../shared/dateTool'
import { loadDetails, saveDetails } from '../../shared/myDetails'
import { useNotice } from '../../shared/notice/NoticeContext'
import { usePanels } from '../../shared/panels/PanelContext'
import { taxIdText, type TaxIdKind } from '../../shared/privateDigits'
import type { FieldValues } from '../../shared/types'
import { useFormFields, useFormValues, useSignLines } from '../../shared/useFormFields'
import { boxItems, itemFor, taxIdValues, type BoxItem } from './boxQuestions'

type Of<K extends BoxItem['kind']> = Extract<BoxItem, { kind: K }>

/** What her taps on a box question do. None of it goes to the AI: a private number stays on this device. */
export interface BoxAnswers {
  today: (item: Of<'date'>) => void
  typeDate: (item: Of<'date'>, text: string) => void
  sign: (item: Of<'sign'>) => void
  /** She picked SSN or EIN. Fills it from You when You has it (true); else she types it next (false). */
  pickNumber: (item: Of<'secret'>, kind: TaxIdKind) => boolean
  saveNumber: (item: Of<'secret'>, kind: TaxIdKind, digits: string, keep: boolean) => void
  /** "Do it later" (or "I'll find it later" for a number): the box is left for later and the card goes on. */
  leave: (item: BoxItem, later: boolean) => void
}

const NOT_KEPT = "That number couldn't be kept on this computer. It is on the form."

/** The questions from the paper's boxes now, and a way to find one by its box even when it was put off. */
export function useBoxItems(skip: ReadonlySet<string>) {
  const doc = useDoc().state.doc
  const fields = useFormFields() ?? []
  const lines = useSignLines() ?? []
  const saved = useFormValues() ?? {}
  const details = loadDetails()
  if (!doc) return { items: [], find: () => null }
  const inputs = { fields, lines, doc, saved, details }
  const items = boxItems({ ...inputs, skip: new Set([...skip, ...doc.laterFields]) })
  const find = (name: string): BoxItem | null => itemFor(boxItems({ ...inputs, skip: new Set() }), name)
  return { items, find }
}

/** The handlers behind the date, sign and private-number cards. `done` moves the card on. */
export function useBoxAnswers(done: (name: string) => void): BoxAnswers {
  const { dispatch } = useDoc()
  const { show } = usePanels()
  const { say } = useNotice()
  const fields = useFormFields() ?? []
  const write = (item: BoxItem, values: FieldValues) => { dispatch({ type: 'setFields', values }); done(item.name) }
  const fromYou = (item: BoxItem, values: FieldValues) => {
    const source = { kind: 'details', private: true } as const
    dispatch({ type: 'fillSure', rows: Object.entries(values).map(([name, value]) => ({ name, value, source })) })
    done(item.name)
  }
  return {
    today: item => write(item, item.fill(todayText(new Date()))),
    typeDate: (item, text) => write(item, item.fill(text)),
    sign: item => show({ id: 'sign', targetBox: item.name }),
    pickNumber: (item, kind) => {
      const mine = loadDetails()[kind]
      if (!mine.trim()) return false
      fromYou(item, taxIdValues(fields, kind, mine))
      return true
    },
    saveNumber: (item, kind, digits, keep) => {
      const values = taxIdValues(fields, kind, digits)
      if (!keep) return write(item, values)
      if (!saveDetails({ ...loadDetails(), [kind]: taxIdText(kind, digits) })) say({ text: NOT_KEPT, tone: 'warning' })
      fromYou(item, values)
    },
    leave: (item, later) => {
      if (later) dispatch({ type: 'markLater', names: [item.name] })
      done(item.name)
    },
  }
}
