#!/usr/bin/env node
// Stand-in for `codex exec` in tests. Behaviour picked by FAKE_CODEX_MODE.
import { writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'

const args = process.argv.slice(2)
const out = args[args.indexOf('-o') + 1]
const seen = {
  home: process.env.HOME,
  codexHome: process.env.CODEX_HOME,
  cwd: process.cwd(),
  envKeys: Object.keys(process.env),
}
let stdin = ''
process.stdin.on('data', d => { stdin += d })
process.stdin.on('end', () => {
  const mode = process.env.FAKE_CODEX_MODE
  if (mode === 'hang-child') {
    // Like the npm launcher: start the real program and wait for it.
    const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'ignore' })
    writeFileSync(process.env.FAKE_CODEX_PID_FILE, String(child.pid))
    return
  }
  if (mode === 'hang') { setTimeout(() => {}, 60_000); return }
  if (mode === 'fail') { process.stderr.write('not logged in'); process.exit(1) }
  writeFileSync(out, JSON.stringify({ args, stdin, ...seen }))
})
