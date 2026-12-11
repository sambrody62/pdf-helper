import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('../install.sh', import.meta.url))
const ASK = 'Ask the person who set this up for the PDF Helper web address, then run this again.'

function run(...args) {
  // A throwaway home folder, in case the check is ever broken and setup runs on.
  const env = { ...process.env, HOME: mkdtempSync(join(tmpdir(), 'install-test-')) }
  delete env.PDF_HELPER_ORIGINS
  return spawnSync('bash', [script, ...args], { encoding: 'utf8', env, timeout: 10_000 })
}

for (const [why, args] of [
  ['no address', []],
  ['the example address', ['https://your-pdf-helper-address']],
  ['not a web address', ['sambrody62.github.io']],
]) {
  test(`install.sh stops with a plain message for ${why}`, () => {
    const r = run(...args)
    assert.equal(r.status, 1)
    assert.ok(r.stderr.includes(ASK), r.stderr)
    assert.ok(!r.stdout.includes('Step 1'), 'nothing is installed')
  })
}

// Runs the whole script with stand-in node/codex/systemctl/curl that only log.
function runWithFakes(env) {
  const home = mkdtempSync(join(tmpdir(), 'install-test-'))
  const bin = join(home, 'fakebin')
  mkdirSync(bin)
  const log = join(home, 'calls.log')
  for (const name of ['node', 'codex', 'systemctl', 'loginctl', 'curl', 'sleep', 'npm', 'sudo']) {
    writeFileSync(join(bin, name), `#!/bin/sh\necho "${name} $*" >> "${log}"\n`)
    chmodSync(join(bin, name), 0o755)
  }
  const r = spawnSync('bash', [script], {
    encoding: 'utf8', timeout: 10_000,
    env: { ...env, HOME: home, USER: 'test', PATH: `${bin}:/usr/bin:/bin` },
  })
  return { r, calls: readFileSync(log, 'utf8'), home }
}

for (const [why, address, origin] of [
  ['an address with a folder', 'https://me.github.io/pdf-helper/', 'https://me.github.io'],
  ['a comma list', 'https://a.example,https://b.example', 'https://a.example'],
]) {
  test(`the final check asks as the app would, for ${why}`, () => {
    const { r, calls, home } = runWithFakes({ PDF_HELPER_ORIGINS: address })
    assert.equal(r.status, 0, r.stderr)
    assert.match(calls, new RegExp(`curl .*-H Origin: ${origin} http://127\\.0\\.0\\.1:4317/health`))
    const unit = readFileSync(join(home, '.config/systemd/user/pdf-helper.service'), 'utf8')
    assert.ok(unit.includes(`PDF_HELPER_ORIGINS=${address}`), unit)
  })
}
