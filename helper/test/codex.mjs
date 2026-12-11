import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { codexArgs, runCodex } from '../codex.mjs'

const fake = fileURLToPath(new URL('./fixtures/fake-codex.mjs', import.meta.url))

test('codexArgs passes the model, read-only sandbox and skips the git check', () => {
  const a = codexArgs({ model: 'm1', outFile: '/t/out.txt', dir: '/t' })
  assert.equal(a[0], 'exec')
  assert.equal(a[a.indexOf('-m') + 1], 'm1')
  assert.equal(a[a.indexOf('-s') + 1], 'read-only')
  assert.ok(a.includes('--skip-git-repo-check'))
  assert.ok(a.includes('--ephemeral'))
  assert.equal(a[a.indexOf('-o') + 1], '/t/out.txt')
  assert.equal(a[a.indexOf('-C') + 1], '/t')
  assert.equal(a.at(-1), '-')
})

test('codexArgs turns off every tool: no shell, no web search, no plugins, no user config', () => {
  const a = codexArgs({ model: 'm1', outFile: '/t/out.txt', dir: '/t' })
  const overrides = a.filter((_, i) => a[i - 1] === '-c')
  for (const off of ['shell_tool', 'unified_exec', 'apps', 'plugins', 'browser_use', 'computer_use',
    'view_image', 'image_generation', 'multi_agent', 'code_mode_host', 'skill_search', 'hooks']) {
    assert.ok(overrides.includes(`features.${off}=false`), `features.${off} should be off`)
  }
  assert.ok(overrides.includes('web_search="disabled"'))
  assert.ok(a.includes('--ignore-user-config'))
  assert.ok(a.includes('--ignore-rules'))
  assert.ok(!a.includes('--disable'), 'unknown --disable names make codex quit, so use -c')
})

test('runCodex hides the real home folder and passes only a few settings', async () => {
  process.env.PDF_HELPER_TEST_SECRET = 'leak'
  try {
    const out = JSON.parse(await runCodex('x', { bin: fake, model: 'm', timeoutMs: 5000, codexHome: '/auth/here' }))
    assert.equal(out.codexHome, '/auth/here')
    assert.notEqual(out.home, process.env.HOME)
    assert.ok(out.cwd.endsWith(out.home.split('/').at(-1)), 'home is the empty run folder')
    assert.match(out.cwd, /pdf-helper-/)
    assert.ok(!out.envKeys.includes('PDF_HELPER_TEST_SECRET'))
  } finally { delete process.env.PDF_HELPER_TEST_SECRET }
})

test('runCodex stops codex when it is told to cancel', async () => {
  const pidFile = join(await mkdtemp(join(tmpdir(), 'fake-codex-')), 'pid')
  const env = { FAKE_CODEX_MODE: 'hang-child', FAKE_CODEX_PID_FILE: pidFile }
  const stop = new AbortController()
  const run = runCodex('x', { bin: fake, model: 'm', timeoutMs: 10_000, env, signal: stop.signal })
  await new Promise(r => setTimeout(r, 400))
  stop.abort()
  await assert.rejects(run, /cancelled/)
  const pid = Number(await readFile(pidFile, 'utf8'))
  await new Promise(r => setTimeout(r, 200))
  assert.throws(() => process.kill(pid, 0), /ESRCH/)
})

test('runCodex sends the prompt on stdin, not as a shell string', async () => {
  const prompt = 'hi; rm -rf / `whoami` $(id) "quotes"'
  const out = JSON.parse(await runCodex(prompt, { bin: fake, model: 'm1', timeoutMs: 5000 }))
  assert.equal(out.stdin, prompt)
  assert.ok(!out.args.some(a => a.includes('rm -rf')))
  assert.equal(out.args[out.args.indexOf('-m') + 1], 'm1')
})

test('runCodex rejects when codex fails', async () => {
  const env = { FAKE_CODEX_MODE: 'fail' }
  await assert.rejects(runCodex('x', { bin: fake, model: 'm', timeoutMs: 5000, env }), /not logged in/)
})

test('runCodex gives up after the timeout', async () => {
  await assert.rejects(runCodex('x', { bin: fake, model: 'm', timeoutMs: 300, env: { FAKE_CODEX_MODE: 'hang' } }), /took too long/)
})

test('the timeout also stops the real codex program the launcher started', async () => {
  const pidFile = join(await mkdtemp(join(tmpdir(), 'fake-codex-')), 'pid')
  const env = { FAKE_CODEX_MODE: 'hang-child', FAKE_CODEX_PID_FILE: pidFile }
  await assert.rejects(runCodex('x', { bin: fake, model: 'm', timeoutMs: 500, env }), /took too long/)
  const pid = Number(await readFile(pidFile, 'utf8'))
  await new Promise(r => setTimeout(r, 200))
  assert.throws(() => process.kill(pid, 0), /ESRCH/)
})
