// Build eval/cases/smoke/form.pdf: a tiny 4-box form for checking the pipeline.
// Usage: npx tsx eval/makeSmoke.ts
import { writeFile } from 'node:fs/promises'
import { PDFDocument, StandardFonts } from 'pdf-lib'

const doc = await PDFDocument.create()
const font = await doc.embedFont(StandardFonts.Helvetica)
const page = doc.addPage([612, 792])
const form = doc.getForm()
const label = (text: string, y: number) => page.drawText(text, { x: 40, y: y + 5, size: 11, font })

label('Full name', 700)
form.createTextField('full_name').addToPage(page, { x: 200, y: 700, width: 250, height: 20 })
label('Date of birth', 660)
form.createTextField('dob').addToPage(page, { x: 200, y: 660, width: 120, height: 20 })
label('I am a U.S. citizen', 620)
form.createCheckBox('us_citizen').addToPage(page, { x: 200, y: 620, width: 15, height: 15 })
label('For office use only: case number', 560)
form.createTextField('office_case_no').addToPage(page, { x: 260, y: 560, width: 150, height: 20 })

await writeFile(new URL('./cases/smoke/form.pdf', import.meta.url), await doc.save())
console.log('wrote eval/cases/smoke/form.pdf')
