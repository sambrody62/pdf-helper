// Print the boxes the app sees in a PDF, to write answer keys against.
// Usage: npx tsx eval/listFields.ts <form.pdf> [--json]
import { listFields } from './lib/fields'

const [path, flag] = process.argv.slice(2)
if (!path) {
  console.error('Usage: npx tsx eval/listFields.ts <form.pdf> [--json]')
  process.exit(1)
}

const fields = await listFields(path)
if (flag === '--json') {
  console.log(JSON.stringify(fields, null, 2))
} else {
  for (const f of fields) {
    const options = f.readOnly ? 'read-only' : f.options?.map(o => `${o.value}=${o.label}`).join('; ') ?? ''
    const place = [f.section, f.row].filter(Boolean).join(' > ')
    console.log([f.name, f.type, `p${f.page}`, place, f.label ?? '', options].join(' | '))
  }
  console.error(`${fields.length} boxes`)
}
